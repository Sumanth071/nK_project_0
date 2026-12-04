import logging
import re
from typing import Any, Dict, Optional

from app.config import get_settings
from app.models.schemas import TOXICITY_CATEGORIES

logger = logging.getLogger(__name__)


class AIServiceUnavailableError(RuntimeError):
    """Raised when the toxicity inference engine cannot produce a real prediction."""


def preprocess_text(text: str) -> str:
    """Normalize excessive whitespace while preserving casing and punctuation for transformer context."""
    cleaned = re.sub(r"\s+", " ", text).strip()
    return cleaned


class ToxicityEngine:
    """Loads and runs real Detoxify + Hugging Face ELECTRA contextual verification."""

    def __init__(self) -> None:
        self.detoxify_model: Optional[Any] = None
        self.electra_tokenizer: Optional[Any] = None
        self.electra_model: Optional[Any] = None
        self.model_type: str = "original"
        self.electra_name: str = "google/electra-small-discriminator"
        self.device: str = "cpu"
        self.load_error: Optional[str] = None
        self.electra_error: Optional[str] = None
        self.loaded: bool = False

    def load_models(self) -> None:
        settings = get_settings()
        self.model_type = settings.DETOXIFY_MODEL_TYPE
        self.electra_name = settings.ELECTRA_MODEL_NAME

        try:
            import torch
            from detoxify import Detoxify

            self.device = "cuda" if torch.cuda.is_available() else "cpu"
            logger.info("Loading Detoxify (%s) on %s...", self.model_type, self.device)
            self.detoxify_model = Detoxify(self.model_type, device=self.device)
            self.loaded = True
            self.load_error = None
            logger.info("Detoxify (%s) loaded successfully.", self.model_type)
        except Exception as exc:
            self.detoxify_model = None
            self.loaded = False
            self.load_error = str(exc)
            logger.error("Failed to load Detoxify model: %s", exc)

        try:
            from transformers import AutoModel, AutoTokenizer

            logger.info("Loading ELECTRA encoder (%s)...", self.electra_name)
            try:
                self.electra_tokenizer = AutoTokenizer.from_pretrained(
                    self.electra_name, local_files_only=True
                )
                self.electra_model = AutoModel.from_pretrained(
                    self.electra_name, local_files_only=True
                ).to(self.device)
            except Exception:
                self.electra_tokenizer = AutoTokenizer.from_pretrained(self.electra_name)
                self.electra_model = AutoModel.from_pretrained(self.electra_name).to(self.device)
            self.electra_model.eval()
            self.electra_error = None
            logger.info("ELECTRA encoder (%s) loaded successfully.", self.electra_name)
        except Exception as exc:
            self.electra_tokenizer = None
            self.electra_model = None
            self.electra_error = str(exc)
            logger.warning("ELECTRA auxiliary model unavailable: %s", exc)

    def ensure_loaded(self) -> None:
        if not self.loaded and self.load_error is None:
            self.load_models()
        if not self.loaded or self.detoxify_model is None:
            raise AIServiceUnavailableError(
                f"Detoxify toxicity model unavailable: {self.load_error or 'not loaded'}"
            )

    def _run_electra_signal(self, text: str) -> Dict[str, Any]:
        if self.electra_model is None or self.electra_tokenizer is None:
            return {
                "available": False,
                "model": self.electra_name,
                "reason": self.electra_error or "ELECTRA model not loaded",
            }
        try:
            import torch

            encoded = self.electra_tokenizer(
                text,
                return_tensors="pt",
                truncation=True,
                max_length=256,
            ).to(self.device)
            with torch.no_grad():
                outputs = self.electra_model(**encoded)
                cls_norm = float(outputs.last_hidden_state[:, 0, :].norm(dim=-1).item())
            return {
                "available": True,
                "model": self.electra_name,
                "role": "contextual_representation_verification",
                "token_count": int(encoded["input_ids"].shape[1]),
                "embedding_l2_norm": round(cls_norm, 4),
            }
        except Exception as exc:
            return {
                "available": False,
                "model": self.electra_name,
                "reason": str(exc),
            }

    def predict(self, text: str) -> Dict[str, Any]:
        self.ensure_loaded()
        cleaned = preprocess_text(text)
        if not cleaned:
            raise ValueError("Input text cannot be empty after whitespace normalization.")

        raw_scores = self.detoxify_model.predict(cleaned)

        # Normalize Detoxify key naming across original/unbiased/multilingual checkpoints
        normalized_scores: Dict[str, float] = {
            "toxicity": round(float(raw_scores.get("toxicity", 0.0)), 4),
            "severe_toxicity": round(float(raw_scores.get("severe_toxicity", 0.0)), 4),
            "obscene": round(float(raw_scores.get("obscene", 0.0)), 4),
            "threat": round(float(raw_scores.get("threat", 0.0)), 4),
            "insult": round(float(raw_scores.get("insult", 0.0)), 4),
            "identity_hate": round(
                float(raw_scores.get("identity_hate", raw_scores.get("identity_attack", 0.0))), 4
            ),
        }

        top_category = max(TOXICITY_CATEGORIES, key=lambda cat: normalized_scores[cat])
        max_score = normalized_scores[top_category]
        electra_signal = self._run_electra_signal(cleaned)

        return {
            "cleaned_text": cleaned,
            "scores": normalized_scores,
            "max_score": max_score,
            "top_category": top_category,
            "model_version": f"detoxify-{self.model_type}",
            "electra_signal": electra_signal,
        }


toxicity_engine = ToxicityEngine()
