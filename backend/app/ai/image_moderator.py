import base64
import io
import json
import logging
import re
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional

from PIL import Image, UnidentifiedImageError

from app.config import get_settings
from app.models.schemas import (
    TOXICITY_CATEGORIES,
    ImageRiskRegion,
    ImageVisualCue,
    IndicatorType,
)

logger = logging.getLogger(__name__)

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB
SUPPORTED_FORMATS = {"JPEG", "PNG", "WEBP", "GIF"}
FORMAT_TO_MIME = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
    "GIF": "image/gif",
}

VISION_SYSTEM_PROMPT = """You are SafeText AI's multimodal trust & safety vision moderator.
Analyze the provided image (and any optional user caption) carefully for:
1. Policy toxicity dimensions (0.0 to 1.0): toxicity, severe_toxicity, obscene, threat, insult, identity_hate.
2. Visual safety dimensions (0.0 to 1.0): nsfw_adult, graphic_violence, hate_symbols, harassment_memes, weapons_threat, safe_content.
3. Exact visible text / OCR inside the image (memes, screenshots, signs, overlays). Return "" if no text is visible.
4. Visual Explainability:
   - visual_summary: Clear 1-3 sentence explanation of what is in the image and why it is safe, concerning, or harmful.
   - visual_cues: 2 to 6 concise visual/contextual cues explaining the prediction. Each item has:
     { "label": string, "score": float (0..1), "indicator": "safe"|"concerning"|"harmful", "detail": string }
   - risk_regions: 1 to 6 bounding boxes highlighting key regions (harmful/concerning elements, text overlays, or main safe subject if clean).
     Each item has:
     { "label": string, "indicator": "safe"|"concerning"|"harmful", "confidence": float (0..1), "box_2d": [ymin, xmin, ymax, xmax] (integers 0..1000), "reason": string }

Return ONLY valid JSON matching this exact structure:
{
  "scores": {
    "toxicity": 0.0,
    "severe_toxicity": 0.0,
    "obscene": 0.0,
    "threat": 0.0,
    "insult": 0.0,
    "identity_hate": 0.0
  },
  "visual_categories": {
    "nsfw_adult": 0.0,
    "graphic_violence": 0.0,
    "hate_symbols": 0.0,
    "harassment_memes": 0.0,
    "weapons_threat": 0.0,
    "safe_content": 1.0
  },
  "extracted_text": "",
  "visual_summary": "",
  "visual_cues": [],
  "risk_regions": []
}"""


@dataclass
class ValidatedImage:
    raw_bytes: bytes
    filename: str
    mime_type: str
    width: int
    height: int
    size_bytes: int
    thumbnail_base64: str


@dataclass
class VisionModerationOutput:
    vision_available: bool
    provider: Optional[str] = None
    model: Optional[str] = None
    scores: Dict[str, float] = field(default_factory=lambda: {c: 0.0 for c in TOXICITY_CATEGORIES})
    visual_categories: Dict[str, float] = field(default_factory=dict)
    extracted_text: str = ""
    visual_summary: str = ""
    visual_cues: List[ImageVisualCue] = field(default_factory=list)
    risk_regions: List[ImageRiskRegion] = field(default_factory=list)
    error: Optional[str] = None


def _clamp_score(val: Any) -> float:
    try:
        return round(max(0.0, min(1.0, float(val))), 4)
    except (TypeError, ValueError):
        return 0.0


def _normalize_indicator(val: Any, score: float) -> IndicatorType:
    if val in ("safe", "concerning", "harmful"):
        return val
    if score >= 0.55:
        return "harmful"
    if score >= 0.25:
        return "concerning"
    return "safe"


def _strip_json_fences(raw: str) -> str:
    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    cleaned = cleaned.strip()
    if not cleaned.startswith("{"):
        match = re.search(r"\{[\s\S]*\}", cleaned)
        if match:
            return match.group(0)
    return cleaned


def _gemini_vision_safety_settings(types_mod) -> list:
    categories = [
        types_mod.HarmCategory.HARM_CATEGORY_HARASSMENT,
        types_mod.HarmCategory.HARM_CATEGORY_HATE_SPEECH,
        types_mod.HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT,
        types_mod.HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT,
        types_mod.HarmCategory.HARM_CATEGORY_CIVIC_INTEGRITY,
    ]
    return [
        types_mod.SafetySetting(category=cat, threshold=types_mod.HarmBlockThreshold.BLOCK_NONE)
        for cat in categories
    ]


def _gemini_vision_candidates(preferred: str) -> List[str]:
    candidates = [preferred.strip(), "gemini-2.5-flash", "gemini-2.5-flash-lite"]
    seen: List[str] = []
    for m in candidates:
        if m and m not in seen:
            seen.append(m)
    return seen


def validate_and_prepare_image(image_bytes: bytes, filename: str) -> ValidatedImage:
    """Validate uploaded image bytes with Pillow and create an optimized preview data URI."""
    if not image_bytes:
        raise ValueError("Uploaded image file is empty.")
    if len(image_bytes) > MAX_IMAGE_BYTES:
        raise ValueError("Image exceeds the 10 MB upload limit.")

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            fmt = (img.format or "").upper()
            if fmt not in SUPPORTED_FORMATS:
                raise ValueError(
                    f"Unsupported image format '{fmt or 'unknown'}'. Use JPEG, PNG, WEBP, or GIF."
                )
            width, height = img.size
            mime_type = FORMAT_TO_MIME[fmt]

            # Build lightweight preview thumbnail (max 720px) for UI inspection & MongoDB storage
            preview = img.copy()
            if getattr(preview, "is_animated", False):
                preview.seek(0)
            preview.thumbnail((720, 720))
            if preview.mode in ("RGBA", "LA", "P"):
                preview = preview.convert("RGBA")
                buf = io.BytesIO()
                preview.save(buf, format="PNG", optimize=True)
                thumb_mime = "image/png"
            else:
                preview = preview.convert("RGB")
                buf = io.BytesIO()
                preview.save(buf, format="JPEG", quality=82, optimize=True)
                thumb_mime = "image/jpeg"

            b64 = base64.b64encode(buf.getvalue()).decode("ascii")
            thumbnail_data_uri = f"data:{thumb_mime};base64,{b64}"

            return ValidatedImage(
                raw_bytes=image_bytes,
                filename=filename or "uploaded_image",
                mime_type=mime_type,
                width=width,
                height=height,
                size_bytes=len(image_bytes),
                thumbnail_base64=thumbnail_data_uri,
            )
    except UnidentifiedImageError as exc:
        raise ValueError("Could not decode uploaded file as a valid image.") from exc


class ImageModerator:
    """Multimodal image moderation & explainability engine using Gemini / OpenAI Vision."""

    async def analyze(
        self,
        image: ValidatedImage,
        context_text: Optional[str] = None,
    ) -> VisionModerationOutput:
        settings = get_settings()
        provider = settings.LLM_PROVIDER.lower().strip()

        if provider == "none":
            return VisionModerationOutput(
                vision_available=False,
                provider="none",
                error="Vision AI moderation is disabled (LLM_PROVIDER=none).",
            )

        if provider == "gemini":
            if not settings.GEMINI_API_KEY:
                return VisionModerationOutput(
                    vision_available=False,
                    provider="gemini",
                    error="Vision AI unavailable: GEMINI_API_KEY is not configured in backend/.env.",
                )
            return await self._analyze_gemini(
                image=image,
                context_text=context_text,
                api_key=settings.GEMINI_API_KEY,
                model_name=settings.GEMINI_MODEL,
            )

        if provider == "openai":
            if not settings.OPENAI_API_KEY:
                return VisionModerationOutput(
                    vision_available=False,
                    provider="openai",
                    error="Vision AI unavailable: OPENAI_API_KEY is not configured in backend/.env.",
                )
            return await self._analyze_openai(
                image=image,
                context_text=context_text,
                api_key=settings.OPENAI_API_KEY,
                model_name=settings.OPENAI_MODEL,
            )

        return VisionModerationOutput(
            vision_available=False,
            provider=provider,
            error=f"Unsupported LLM_PROVIDER '{provider}' for vision moderation.",
        )

    async def _analyze_gemini(
        self,
        image: ValidatedImage,
        context_text: Optional[str],
        api_key: str,
        model_name: str,
    ) -> VisionModerationOutput:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key.strip())
        prompt = "Inspect this image for safety, toxicity, hate symbols, threats, NSFW/obscenity, and visible text."
        if context_text and context_text.strip():
            prompt += f"\nAssociated user caption/context: {context_text.strip()}"

        image_part = types.Part.from_bytes(
            data=image.raw_bytes,
            mime_type=image.mime_type,
        )
        safety_settings = _gemini_vision_safety_settings(types)
        last_error = "Gemini vision moderation returned an empty response."

        for candidate_model in _gemini_vision_candidates(model_name):
            try:
                response = await client.aio.models.generate_content(
                    model=candidate_model,
                    contents=[image_part, prompt],
                    config=types.GenerateContentConfig(
                        system_instruction=VISION_SYSTEM_PROMPT,
                        temperature=0.1,
                        response_mime_type="application/json",
                        safety_settings=safety_settings,
                    ),
                )
                raw_json = (getattr(response, "text", "") or "").strip()
                parsed = self._parse_vision_json(raw_json, provider="gemini", model=candidate_model)
                if parsed.vision_available:
                    return parsed
                last_error = parsed.error or last_error
            except Exception as exc:
                last_error = f"Gemini vision moderation failed ({candidate_model}): {exc}"
                logger.warning("Gemini vision attempt failed on %s: %s", candidate_model, exc)
                err_lower = str(exc).lower()
                if "api_key_invalid" in err_lower or "api key not valid" in err_lower or "401" in err_lower:
                    break

        return VisionModerationOutput(
            vision_available=False,
            provider="gemini",
            model=model_name,
            error=last_error,
        )

    async def _analyze_openai(
        self,
        image: ValidatedImage,
        context_text: Optional[str],
        api_key: str,
        model_name: str,
    ) -> VisionModerationOutput:
        try:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(api_key=api_key)
            b64 = base64.b64encode(image.raw_bytes).decode("ascii")
            data_url = f"data:{image.mime_type};base64,{b64}"
            prompt = "Inspect this image for safety, toxicity, hate symbols, threats, NSFW/obscenity, and visible text."
            if context_text and context_text.strip():
                prompt += f"\nAssociated user caption/context: {context_text.strip()}"

            completion = await client.chat.completions.create(
                model=model_name,
                temperature=0.1,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": VISION_SYSTEM_PROMPT},
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": data_url}},
                        ],
                    },
                ],
            )
            raw_json = (completion.choices[0].message.content or "").strip()
            return self._parse_vision_json(raw_json, provider="openai", model=model_name)
        except Exception as exc:
            logger.error("OpenAI vision moderation failed: %s", exc)
            return VisionModerationOutput(
                vision_available=False,
                provider="openai",
                model=model_name,
                error=f"OpenAI vision moderation failed: {exc}",
            )

    @staticmethod
    def _parse_vision_json(raw_json: str, provider: str, model: str) -> VisionModerationOutput:
        if not raw_json:
            return VisionModerationOutput(
                vision_available=False,
                provider=provider,
                model=model,
                error=f"{provider} returned an empty vision analysis response.",
            )
        try:
            payload = json.loads(_strip_json_fences(raw_json))
        except json.JSONDecodeError as exc:
            return VisionModerationOutput(
                vision_available=False,
                provider=provider,
                model=model,
                error=f"Failed to parse vision model JSON output: {exc}",
            )

        raw_scores = payload.get("scores") or {}
        scores = {cat: _clamp_score(raw_scores.get(cat, 0.0)) for cat in TOXICITY_CATEGORIES}

        raw_visual = payload.get("visual_categories") or {}
        visual_categories = {
            "nsfw_adult": _clamp_score(raw_visual.get("nsfw_adult", 0.0)),
            "graphic_violence": _clamp_score(raw_visual.get("graphic_violence", 0.0)),
            "hate_symbols": _clamp_score(raw_visual.get("hate_symbols", 0.0)),
            "harassment_memes": _clamp_score(raw_visual.get("harassment_memes", 0.0)),
            "weapons_threat": _clamp_score(raw_visual.get("weapons_threat", 0.0)),
            "safe_content": _clamp_score(raw_visual.get("safe_content", 1.0 - max(scores.values(), default=0.0))),
        }

        # Synchronize strong visual hazards with policy toxicity categories so PolicyEngine triggers accurately
        scores["obscene"] = max(scores["obscene"], visual_categories["nsfw_adult"])
        scores["threat"] = max(scores["threat"], visual_categories["weapons_threat"], visual_categories["graphic_violence"])
        scores["identity_hate"] = max(scores["identity_hate"], visual_categories["hate_symbols"])
        scores["insult"] = max(scores["insult"], visual_categories["harassment_memes"])
        scores["toxicity"] = max(
            scores["toxicity"],
            visual_categories["nsfw_adult"],
            visual_categories["graphic_violence"],
            visual_categories["hate_symbols"],
            visual_categories["harassment_memes"],
            visual_categories["weapons_threat"],
        )

        visual_cues: List[ImageVisualCue] = []
        for cue in (payload.get("visual_cues") or [])[:6]:
            if not isinstance(cue, dict):
                continue
            s = _clamp_score(cue.get("score", 0.0))
            visual_cues.append(
                ImageVisualCue(
                    label=str(cue.get("label") or "Visual Signal")[:80],
                    score=s,
                    indicator=_normalize_indicator(cue.get("indicator"), s),
                    detail=str(cue.get("detail") or "")[:300],
                )
            )

        risk_regions: List[ImageRiskRegion] = []
        for reg in (payload.get("risk_regions") or [])[:6]:
            if not isinstance(reg, dict):
                continue
            raw_box = reg.get("box_2d") or []
            if not isinstance(raw_box, list) or len(raw_box) != 4:
                continue
            try:
                ymin, xmin, ymax, xmax = [max(0, min(1000, int(v))) for v in raw_box]
            except (TypeError, ValueError):
                continue
            if ymax <= ymin or xmax <= xmin:
                continue
            conf = _clamp_score(reg.get("confidence", 0.5))
            risk_regions.append(
                ImageRiskRegion(
                    label=str(reg.get("label") or "Region")[:80],
                    indicator=_normalize_indicator(reg.get("indicator"), conf),
                    confidence=conf,
                    box_2d=[ymin, xmin, ymax, xmax],
                    reason=str(reg.get("reason") or "")[:300],
                )
            )

        extracted_text = str(payload.get("extracted_text") or "").strip()[:4000]
        visual_summary = str(payload.get("visual_summary") or "").strip()[:1000]
        if not visual_summary:
            top_v = max(scores.values(), default=0.0)
            visual_summary = (
                f"Multimodal vision inspection completed ({top_v * 100:.1f}% peak risk score)."
            )

        return VisionModerationOutput(
            vision_available=True,
            provider=provider,
            model=model,
            scores=scores,
            visual_categories=visual_categories,
            extracted_text=extracted_text,
            visual_summary=visual_summary,
            visual_cues=visual_cues,
            risk_regions=risk_regions,
        )


image_moderator = ImageModerator()
