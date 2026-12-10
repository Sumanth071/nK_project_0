import logging
import re
from typing import Dict, List, Optional, Tuple

from app.ai.toxicity import ToxicityEngine, preprocess_text
from app.config import get_settings
from app.models.schemas import (
    TOXICITY_CATEGORIES,
    ExplanationResult,
    IndicatorType,
    SentenceExplanation,
    TokenAttribution,
)

logger = logging.getLogger(__name__)

# Fallback index order for Detoxify 'original' if class_names is not exposed
DEFAULT_CLASS_INDEX_MAP: Dict[str, int] = {
    "toxicity": 0,
    "severe_toxicity": 1,
    "obscene": 2,
    "threat": 3,
    "insult": 4,
    "identity_hate": 5,
    "identity_attack": 5,
}

# Common grammatical function words that often absorb gradient bleed in transformers
NEUTRAL_FUNCTION_WORDS = {
    "a", "an", "the", "and", "or", "but", "if", "then", "else", "when", "while",
    "in", "on", "at", "to", "for", "of", "with", "by", "from", "as", "into", "onto",
    "is", "am", "are", "was", "were", "be", "been", "being", "have", "has", "had",
    "do", "does", "did", "will", "would", "can", "could", "should", "shall", "may", "might",
    "this", "that", "these", "those", "it", "its", "here", "there", "very", "just", "so",
    "i", "me", "my", "mine", "we", "us", "our", "ours", "your", "yours", "their", "theirs",
}


def _classify_indicator(score: float) -> IndicatorType:
    if score >= 0.32:
        return "harmful"
    if score >= 0.12:
        return "concerning"
    return "safe"


def _strip_word_punct(word: str) -> str:
    return re.sub(r"^[^\w]+|[^\w]+$", "", word.lower())


def _split_sentences(text: str) -> List[str]:
    parts = [s.strip() for s in re.split(r"(?<=[.!?।॥])\s+|\n+", text) if s.strip()]
    return parts if parts else [text]


def _resolve_target_index(engine: ToxicityEngine, target_category: str) -> int:
    """Resolve logit index dynamically from the loaded Detoxify checkpoint class_names."""
    class_names = getattr(engine.detoxify_model, "class_names", None)
    if isinstance(class_names, (list, tuple)) and class_names:
        lookup_keys = [target_category]
        if target_category == "identity_hate":
            lookup_keys.append("identity_attack")
        for key in lookup_keys:
            if key in class_names:
                return class_names.index(key)
    return DEFAULT_CLASS_INDEX_MAP.get(target_category, 0)


def _extract_category_scores(batch_preds: Dict[str, object], count: int) -> List[Dict[str, float]]:
    """Normalize Detoxify batch prediction dictionary into per-item 6-category score dicts."""
    normalized: List[Dict[str, float]] = []
    for i in range(count):
        item_scores: Dict[str, float] = {}
        for cat in TOXICITY_CATEGORIES:
            raw_vals = batch_preds.get(cat)
            if raw_vals is None and cat == "identity_hate":
                raw_vals = batch_preds.get("identity_attack")
            if isinstance(raw_vals, list) and i < len(raw_vals):
                item_scores[cat] = round(float(raw_vals[i]), 4)
            elif isinstance(raw_vals, (int, float)) and i == 0:
                item_scores[cat] = round(float(raw_vals), 4)
            else:
                item_scores[cat] = 0.0
        normalized.append(item_scores)
    return normalized


class ToxicityExplainer:
    """Computes calibrated token/word-level and sentence-level XAI using Captum LIG + causal LOO."""

    def explain(
        self,
        engine: ToxicityEngine,
        text: str,
        target_category: str,
        scores: Dict[str, float],
    ) -> ExplanationResult:
        settings = get_settings()
        if not settings.ENABLE_EXPLAINABILITY:
            return ExplanationResult(
                available=False,
                method="disabled",
                reason="Explainability is disabled by server configuration (ENABLE_EXPLAINABILITY=false).",
            )

        if not engine.loaded or engine.detoxify_model is None:
            return ExplanationResult(
                available=False,
                method=settings.EXPLAINABILITY_METHOD,
                reason="Toxicity model is unavailable; cannot compute attributions.",
            )

        cleaned = preprocess_text(text)
        if not cleaned:
            return ExplanationResult(
                available=False,
                method=settings.EXPLAINABILITY_METHOD,
                reason="Input text is empty after whitespace normalization.",
            )

        hf_model = getattr(engine.detoxify_model, "model", None)
        tokenizer = getattr(engine.detoxify_model, "tokenizer", None)

        if hf_model is None or tokenizer is None:
            return ExplanationResult(
                available=False,
                method="captum-lig",
                reason="Underlying transformer model or tokenizer not exposed for attribution.",
            )

        try:
            if settings.EXPLAINABILITY_METHOD.lower() == "shap":
                return self._explain_with_shap(engine, cleaned, target_category, scores)
            return self._explain_with_captum(engine, hf_model, tokenizer, engine.device, cleaned, target_category, scores)
        except Exception as exc:
            logger.warning("Primary explainability failed (%s); attempting perturbation fallback.", exc)
            try:
                return self._explain_with_perturbation(engine, cleaned, target_category, scores)
            except Exception as fallback_exc:
                logger.warning("Perturbation fallback failed: %s", fallback_exc)
                return ExplanationResult(
                    available=False,
                    method=settings.EXPLAINABILITY_METHOD,
                    reason=f"Explainability computation unavailable: {exc}",
                )

    def _compute_loo_word_impacts(
        self,
        engine: ToxicityEngine,
        words: List[str],
        target_category: str,
        base_score: float,
    ) -> Optional[List[float]]:
        """Measure genuine causal probability drop when each word is removed."""
        if len(words) <= 1 or len(words) > 45:
            return None
        key = "identity_attack" if target_category == "identity_hate" else target_category
        masked_inputs = [
            " ".join(w for j, w in enumerate(words) if j != i)
            for i in range(len(words))
        ]
        batch_preds = engine.detoxify_model.predict(masked_inputs)
        cat_vals = batch_preds.get(key)
        if cat_vals is None and key == "identity_attack":
            cat_vals = batch_preds.get("identity_hate")
        if isinstance(cat_vals, (int, float)):
            cat_vals = [float(cat_vals)]
        if not isinstance(cat_vals, list) or len(cat_vals) != len(words):
            return None
        return [base_score - float(masked_score) for masked_score in cat_vals]

    def _explain_with_captum(
        self,
        engine: ToxicityEngine,
        hf_model,
        tokenizer,
        device: str,
        text: str,
        target_category: str,
        scores: Dict[str, float],
    ) -> ExplanationResult:
        import torch
        from captum.attr import LayerIntegratedGradients

        target_idx = _resolve_target_index(engine, target_category)
        encoded = tokenizer(
            text,
            return_tensors="pt",
            truncation=True,
            max_length=256,
        )
        input_ids = encoded["input_ids"].to(device)
        attention_mask = encoded["attention_mask"].to(device)

        pad_id = tokenizer.pad_token_id if tokenizer.pad_token_id is not None else 0
        baseline_ids = input_ids.clone()
        if baseline_ids.shape[1] > 2:
            baseline_ids[:, 1:-1] = pad_id

        embeddings_layer = hf_model.get_input_embeddings()

        # Attribute on raw pre-sigmoid logits to prevent sigmoid saturation on high-confidence inputs
        def forward_func(ids, mask):
            logits = hf_model(input_ids=ids, attention_mask=mask).logits
            return logits[:, target_idx]

        lig = LayerIntegratedGradients(forward_func, embeddings_layer)
        attributions = lig.attribute(
            inputs=input_ids,
            baselines=baseline_ids,
            additional_forward_args=(attention_mask,),
            n_steps=20,
            internal_batch_size=10,
        )

        token_scores = attributions.sum(dim=-1).squeeze(0).detach().cpu().tolist()
        if isinstance(token_scores, float):
            token_scores = [token_scores]

        raw_tokens = tokenizer.convert_ids_to_tokens(input_ids.squeeze(0).tolist())
        unk_token = getattr(tokenizer, "unk_token", "[UNK]")
        boundary_specials = {
            tok
            for tok in (getattr(tokenizer, "all_special_tokens", []) or [])
            if tok != unk_token
        }

        if any(tok == unk_token for tok in raw_tokens):
            return self._explain_with_perturbation(engine, text, target_category, scores)

        word_spans = self._merge_subword_tokens(raw_tokens, token_scores, boundary_specials)
        if not word_spans:
            return self._explain_with_perturbation(engine, text, target_category, scores)

        # Calibrate Captum LIG with causal Leave-One-Out occlusion over the merged words
        base_score = float(scores.get(target_category, 0.0))
        words_only = [w for w, _ in word_spans]
        loo_impacts = self._compute_loo_word_impacts(engine, words_only, target_category, base_score)

        if loo_impacts is not None:
            max_lig = max((abs(s) for _, s in word_spans), default=1.0) or 1.0
            max_loo = max((abs(v) for v in loo_impacts), default=1.0) or 1.0
            calibrated_spans: List[Tuple[str, float]] = []
            for (word, lig_raw), loo_raw in zip(word_spans, loo_impacts):
                lig_norm = lig_raw / max_lig
                loo_norm = loo_raw / max_loo
                clean_w = _strip_word_punct(word)
                # Suppress transformer gradient bleed on neutral stopwords when LOO shows no real causal impact
                if clean_w in NEUTRAL_FUNCTION_WORDS and loo_raw < 0.04:
                    blended = min(0.0, lig_norm * 0.2)
                elif base_score >= 0.15 and loo_raw > 0.01:
                    blended = 0.60 * max(0.0, loo_norm) + 0.40 * max(0.0, lig_norm)
                elif base_score >= 0.15 and loo_raw <= 0.0 and lig_norm > 0:
                    blended = 0.25 * lig_norm
                else:
                    blended = 0.50 * lig_norm + 0.50 * loo_norm
                calibrated_spans.append((word, blended))
            word_spans = calibrated_spans

        return self._build_result(
            engine=engine,
            text=text,
            method="captum-lig-causal",
            target_category=target_category,
            scores=scores,
            word_spans=word_spans,
        )

    def _explain_with_perturbation(
        self,
        engine: ToxicityEngine,
        text: str,
        target_category: str,
        scores: Dict[str, float],
    ) -> ExplanationResult:
        """Leave-one-out batched word attribution fallback for Indic scripts, code-mix, emojis, and [UNK] spans."""
        words = [w for w in text.split() if w.strip()]
        if not words:
            words = [text]

        base_score = float(scores.get(target_category, 0.0))
        if len(words) == 1:
            word_spans: List[Tuple[str, float]] = [(words[0], base_score)]
        else:
            loo_impacts = self._compute_loo_word_impacts(engine, words, target_category, base_score)
            if loo_impacts is None:
                loo_impacts = [base_score] * len(words)
            word_spans = list(zip(words, loo_impacts))

        return self._build_result(
            engine=engine,
            text=text,
            method="captum-perturbation-occlusion",
            target_category=target_category,
            scores=scores,
            word_spans=word_spans,
        )

    def _explain_with_shap(
        self,
        engine: ToxicityEngine,
        text: str,
        target_category: str,
        scores: Dict[str, float],
    ) -> ExplanationResult:
        import shap

        def predict_fn(texts):
            out = []
            for t in texts:
                pred = engine.detoxify_model.predict(str(t))
                key = "identity_attack" if target_category == "identity_hate" and "identity_attack" in pred else target_category
                out.append([float(pred.get(key, 0.0))])
            return out

        masker = shap.maskers.Text(r"\W+")
        explainer = shap.Explainer(predict_fn, masker)
        shap_values = explainer([text])
        tokens = shap_values.data[0]
        vals = shap_values.values[0][:, 0]
        word_spans = [(str(tok).strip(), float(val)) for tok, val in zip(tokens, vals) if str(tok).strip()]
        return self._build_result(
            engine=engine,
            text=text,
            method="shap-partition-explainer",
            target_category=target_category,
            scores=scores,
            word_spans=word_spans,
        )

    @staticmethod
    def _merge_subword_tokens(
        raw_tokens: List[str],
        token_scores: List[float],
        special_tokens: set,
    ) -> List[tuple]:
        """Merge WordPiece (##), RoBERTa (Ġ), and SentencePiece (▁) subwords into readable words."""
        words: List[tuple] = []
        current_word = ""
        current_score = 0.0

        for tok, score in zip(raw_tokens, token_scores):
            if tok in special_tokens:
                continue
            if tok.startswith("##"):
                current_word += tok[2:]
                current_score += score
            elif tok.startswith("Ġ") or tok.startswith("▁"):
                if current_word:
                    words.append((current_word, current_score))
                current_word = tok[1:]
                current_score = score
            elif current_word and tok in {".", ",", "!", "?", ";", ":", "'", '"', ")", "]", "%"}:
                current_word += tok
                current_score += score
            elif current_word and current_word.endswith(("'", "-", "(")):
                current_word += tok
                current_score += score
            else:
                if current_word:
                    words.append((current_word, current_score))
                current_word = tok
                current_score = score

        if current_word:
            words.append((current_word, current_score))

        return words

    @staticmethod
    def _analyze_sentences(
        engine: ToxicityEngine,
        text: str,
        tokens: List[TokenAttribution],
        fallback_scores: Dict[str, float],
    ) -> List[SentenceExplanation]:
        raw_sentences = _split_sentences(text)
        try:
            batch_preds = engine.detoxify_model.predict(raw_sentences)
            per_sentence_scores = _extract_category_scores(batch_preds, len(raw_sentences))
        except Exception:
            per_sentence_scores = [fallback_scores for _ in raw_sentences]

        risky_words = [
            t.word for t in sorted(tokens, key=lambda x: x.score, reverse=True)
            if t.indicator in ("harmful", "concerning")
        ]

        results: List[SentenceExplanation] = []
        for idx, (sent_text, s_scores) in enumerate(zip(raw_sentences, per_sentence_scores), start=1):
            top_cat = max(TOXICITY_CATEGORIES, key=lambda c: s_scores.get(c, 0.0))
            top_val = float(s_scores.get(top_cat, 0.0))
            if top_val >= 0.50:
                ind: IndicatorType = "harmful"
            elif top_val >= 0.20:
                ind = "concerning"
            else:
                ind = "safe"

            sent_lower = sent_text.lower()
            matched_keys: List[str] = []
            for w in risky_words:
                clean = _strip_word_punct(w)
                if (clean and clean in sent_lower) or (w.lower() in sent_lower):
                    if w not in matched_keys:
                        matched_keys.append(w)
                if len(matched_keys) >= 4:
                    break

            cat_label = top_cat.replace("_", " ").title()
            if ind == "harmful":
                if matched_keys:
                    words_str = ", ".join(f"'{w}'" for w in matched_keys[:3])
                    reason = f"High {cat_label} risk ({top_val * 100:.1f}%), strongly driven by {words_str}."
                else:
                    reason = f"High {cat_label} risk detected across the sentence phrasing ({top_val * 100:.1f}%)."
            elif ind == "concerning":
                if matched_keys:
                    words_str = ", ".join(f"'{w}'" for w in matched_keys[:3])
                    reason = f"Moderate {cat_label} tone ({top_val * 100:.1f}%) around {words_str}."
                else:
                    reason = f"Borderline {cat_label} phrasing ({top_val * 100:.1f}%) — worth a quick review."
            else:
                reason = f"Respectful and safe phrasing ({top_val * 100:.1f}% peak risk)."

            results.append(
                SentenceExplanation(
                    index=idx,
                    text=sent_text,
                    top_category=top_cat,
                    score=round(top_val, 4),
                    indicator=ind,
                    key_words=matched_keys,
                    reason=reason,
                )
            )
        return results

    @staticmethod
    def _build_result(
        engine: ToxicityEngine,
        text: str,
        method: str,
        target_category: str,
        scores: Dict[str, float],
        word_spans: List[tuple],
    ) -> ExplanationResult:
        if not word_spans:
            return ExplanationResult(
                available=False,
                method=method,
                reason="No analyzable word tokens produced.",
            )

        max_abs = max((abs(s) for _, s in word_spans), default=1.0) or 1.0
        category_prob = float(scores.get(target_category, 0.0))
        scale = (
            max(0.03, category_prob * 1.35)
            if category_prob < 0.05
            else min(1.0, max(0.15, category_prob * 1.35))
        )

        tokens: List[TokenAttribution] = []
        for word, raw in word_spans:
            norm_score = round(max(0.0, raw / max_abs), 4) if raw > 0 else round(raw / max_abs, 4)
            adjusted_score = round(norm_score * scale, 4) if norm_score > 0 else norm_score
            # Extra guardrail against flagging common stopwords unless they truly caused a major score shift
            if _strip_word_punct(word) in NEUTRAL_FUNCTION_WORDS and adjusted_score > 0:
                adjusted_score = round(min(adjusted_score, 0.08), 4)
            indicator = _classify_indicator(adjusted_score)
            tokens.append(TokenAttribution(word=word, score=adjusted_score, indicator=indicator))

        influential = [
            t.word
            for t in sorted(tokens, key=lambda item: item.score, reverse=True)
            if t.indicator in ("harmful", "concerning")
        ][:6]

        sentences = ToxicityExplainer._analyze_sentences(engine, text, tokens, scores)

        top_score = float(scores.get(target_category, 0.0))
        cat_label = target_category.replace("_", " ").title()
        secondary_cats = [
            f"{c.replace('_', ' ').title()} ({scores[c] * 100:.0f}%)"
            for c in TOXICITY_CATEGORIES
            if c != target_category and float(scores.get(c, 0.0)) >= 0.35
        ]

        if influential:
            drivers_str = ", ".join(f"'{w}'" for w in influential[:4])
            summary = (
                f"Highest risk detected in {cat_label} ({top_score * 100:.1f}% confidence). "
                f"Primary attribution drivers: {drivers_str}."
            )
            if len(sentences) > 1:
                risky_sents = [s for s in sentences if s.indicator in ("harmful", "concerning")]
                safe_count = len(sentences) - len(risky_sents)
                if risky_sents:
                    lead = risky_sents[0]
                    human_explanation = (
                        f"Analyzed {len(sentences)} sentences: Sentence {lead.index} carries the highest "
                        f"{lead.top_category.replace('_', ' ').title()} risk ({lead.score * 100:.1f}%), driven by "
                        f"{drivers_str}. {safe_count} sentence(s) remained respectful."
                    )
                else:
                    human_explanation = (
                        f"Across {len(sentences)} sentences, {cat_label} reached {top_score * 100:.1f}%, "
                        f"mainly influenced by {drivers_str}."
                    )
            else:
                sec_note = f" Secondary signals: {', '.join(secondary_cats)}." if secondary_cats else ""
                human_explanation = (
                    f"This sentence scored {top_score * 100:.1f}% for {cat_label} primarily because of "
                    f"{drivers_str}.{sec_note}"
                )
        else:
            summary = (
                f"No strongly harmful word attributions identified for {cat_label} "
                f"({top_score * 100:.1f}% confidence)."
            )
            if top_score < 0.20:
                human_explanation = (
                    f"This message is respectful and constructive ({top_score * 100:.1f}% peak risk). "
                    f"No offensive, threatening, or hateful words were detected."
                )
            else:
                human_explanation = (
                    f"The overall tone was rated {top_score * 100:.1f}% for {cat_label} based on full-sentence context "
                    f"rather than a single isolated slur."
                )

        return ExplanationResult(
            available=True,
            method=method,
            summary=summary,
            human_explanation=human_explanation,
            target_category=target_category,
            tokens=tokens,
            influential_words=influential,
            sentences=sentences,
        )


toxicity_explainer = ToxicityExplainer()
