import logging
from typing import Dict, List

from app.ai.toxicity import ToxicityEngine, preprocess_text
from app.config import get_settings
from app.models.schemas import ExplanationResult, IndicatorType, TokenAttribution

logger = logging.getLogger(__name__)

# Align our schema category to Detoxify class index order
DETOXIFY_CLASS_INDEX_MAP: Dict[str, int] = {
    "toxicity": 0,
    "severe_toxicity": 1,
    "obscene": 2,
    "threat": 3,
    "insult": 4,
    "identity_hate": 5,
}


def _classify_indicator(score: float) -> IndicatorType:
    if score >= 0.25:
        return "harmful"
    if score >= 0.07:
        return "concerning"
    return "safe"


class ToxicityExplainer:
    """Computes genuine token/word-level attribution using Captum LayerIntegratedGradients."""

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
            return self._explain_with_captum(hf_model, tokenizer, engine.device, cleaned, target_category, scores)
        except Exception as exc:
            logger.warning("Explainability computation failed: %s", exc)
            return ExplanationResult(
                available=False,
                method=settings.EXPLAINABILITY_METHOD,
                reason=f"Explainability computation unavailable: {exc}",
            )

    def _explain_with_captum(
        self,
        hf_model,
        tokenizer,
        device: str,
        text: str,
        target_category: str,
        scores: Dict[str, float],
    ) -> ExplanationResult:
        import torch
        from captum.attr import LayerIntegratedGradients

        target_idx = DETOXIFY_CLASS_INDEX_MAP.get(target_category, 0)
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
        # Keep CLS/SEP special tokens at boundaries, replace content tokens with pad_id
        if baseline_ids.shape[1] > 2:
            baseline_ids[:, 1:-1] = pad_id

        embeddings_layer = hf_model.get_input_embeddings()

        def forward_func(ids, mask):
            logits = hf_model(input_ids=ids, attention_mask=mask).logits
            return torch.sigmoid(logits[:, target_idx])

        lig = LayerIntegratedGradients(forward_func, embeddings_layer)
        attributions = lig.attribute(
            inputs=input_ids,
            baselines=baseline_ids,
            additional_forward_args=(attention_mask,),
            n_steps=16,
            internal_batch_size=8,
        )

        # Sum across hidden dimension -> signed per-token impact
        token_scores = attributions.sum(dim=-1).squeeze(0).detach().cpu().tolist()
        if isinstance(token_scores, float):
            token_scores = [token_scores]

        raw_tokens = tokenizer.convert_ids_to_tokens(input_ids.squeeze(0).tolist())
        special_tokens = set(getattr(tokenizer, "all_special_tokens", []) or [])
        word_spans = self._merge_subword_tokens(raw_tokens, token_scores, special_tokens)
        return self._build_result(
            method="captum-layer-integrated-gradients",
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
    def _build_result(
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
        tokens: List[TokenAttribution] = []
        for word, raw in word_spans:
            # Normalize positive toxicity push to [0, 1]; negative pushes reduce toxicity (safe)
            norm_score = round(max(0.0, raw / max_abs), 4) if raw > 0 else round(raw / max_abs, 4)
            # Scale down if overall category probability is very low so safe text doesn't look red
            category_prob = scores.get(target_category, 0.0)
            adjusted_score = round(norm_score * min(1.0, max(0.15, category_prob * 1.35)), 4) if norm_score > 0 else norm_score
            indicator = _classify_indicator(adjusted_score)
            tokens.append(TokenAttribution(word=word, score=adjusted_score, indicator=indicator))

        influential = [
            t.word
            for t in sorted(tokens, key=lambda item: item.score, reverse=True)
            if t.indicator in ("harmful", "concerning")
        ][:6]

        top_score = scores.get(target_category, 0.0)
        cat_label = target_category.replace("_", " ").title()
        if influential:
            summary = (
                f"Highest risk detected in {cat_label} ({top_score * 100:.1f}% confidence). "
                f"Primary attribution drivers: {', '.join(repr(w) for w in influential[:4])}."
            )
        else:
            summary = (
                f"No strongly harmful word attributions identified for {cat_label} "
                f"({top_score * 100:.1f}% confidence)."
            )

        return ExplanationResult(
            available=True,
            method=method,
            summary=summary,
            target_category=target_category,
            tokens=tokens,
            influential_words=influential,
        )


toxicity_explainer = ToxicityExplainer()
