import logging
from typing import List
from app.config import get_settings
from app.models.schemas import RewriteResponse

logger = logging.getLogger(__name__)

REWRITE_SYSTEM_PROMPT = (
    "You are SafeText AI's respectful communication assistant. "
    "Rewrite the user's message so that it preserves the original core meaning, facts, and intent, "
    "while completely removing profanity, insults, threats, hate speech, or aggressive phrasing. "
    "Keep the tone natural, constructive, and polite. Return ONLY the rewritten message text without quotes or commentary."
)


def _gemini_moderation_safety_settings(types_mod) -> list:
    """Disable Gemini output blocks for moderation inputs so toxic messages can be safely rewritten."""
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


def _gemini_candidate_models(preferred: str) -> List[str]:
    candidates = [preferred.strip(), "gemini-2.5-flash", "gemini-2.5-flash-lite"]
    seen = []
    for m in candidates:
        if m and m not in seen:
            seen.append(m)
    return seen


def _clean_rewrite_text(raw: str) -> str:
    cleaned = (raw or "").strip()
    if len(cleaned) >= 2 and (
        (cleaned[0] == '"' and cleaned[-1] == '"')
        or (cleaned[0] == "'" and cleaned[-1] == "'")
    ):
        cleaned = cleaned[1:-1].strip()
    return cleaned


class RespectfulRewriter:
    """Server-side Generative AI rewriter using configured Gemini or OpenAI credentials."""

    async def rewrite(self, original_text: str) -> RewriteResponse:
        settings = get_settings()
        provider = settings.LLM_PROVIDER.lower().strip()

        if provider == "none":
            return RewriteResponse(
                available=False,
                original_text=original_text,
                error="Generative AI rewriting is disabled (LLM_PROVIDER=none).",
            )

        if provider == "gemini":
            api_key = (settings.GEMINI_API_KEY or "").strip()
            if not api_key:
                return RewriteResponse(
                    available=False,
                    provider="gemini",
                    original_text=original_text,
                    error="Generative AI rewriting unavailable: GEMINI_API_KEY is not configured in backend/.env.",
                )
            return await self._rewrite_gemini(original_text, api_key, settings.GEMINI_MODEL)

        if provider == "openai":
            api_key = (settings.OPENAI_API_KEY or "").strip()
            if not api_key:
                return RewriteResponse(
                    available=False,
                    provider="openai",
                    original_text=original_text,
                    error="Generative AI rewriting unavailable: OPENAI_API_KEY is not configured in backend/.env.",
                )
            return await self._rewrite_openai(original_text, api_key, settings.OPENAI_MODEL)

        return RewriteResponse(
            available=False,
            provider=provider,
            original_text=original_text,
            error=f"Unsupported LLM_PROVIDER '{provider}'. Configure 'gemini' or 'openai'.",
        )

    async def _rewrite_gemini(self, text: str, api_key: str, model_name: str) -> RewriteResponse:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        safety_settings = _gemini_moderation_safety_settings(types)
        last_error = "Gemini returned an empty rewrite response."

        for candidate_model in _gemini_candidate_models(model_name):
            try:
                response = await client.aio.models.generate_content(
                    model=candidate_model,
                    contents=f"Rewrite respectfully while preserving meaning:\n\n{text}",
                    config=types.GenerateContentConfig(
                        system_instruction=REWRITE_SYSTEM_PROMPT,
                        temperature=0.3,
                        safety_settings=safety_settings,
                    ),
                )
                rewritten = _clean_rewrite_text(getattr(response, "text", "") or "")
                if rewritten:
                    return RewriteResponse(
                        available=True,
                        provider="gemini",
                        model=candidate_model,
                        original_text=text,
                        rewritten_text=rewritten,
                        explanation="Abusive or hostile phrasing was replaced with constructive, intent-preserving wording.",
                    )
                last_error = f"Gemini ({candidate_model}) returned an empty rewrite response."
            except Exception as exc:
                last_error = f"Gemini rewrite failed ({candidate_model}): {exc}"
                logger.warning("Gemini rewrite attempt failed on %s: %s", candidate_model, exc)
                # Do not retry fallback models when API key itself is invalid/unauthorized
                err_lower = str(exc).lower()
                if "api_key_invalid" in err_lower or "api key not valid" in err_lower or "401" in err_lower:
                    break

        return RewriteResponse(
            available=False,
            provider="gemini",
            model=model_name,
            original_text=text,
            error=last_error,
        )

    async def _rewrite_openai(self, text: str, api_key: str, model_name: str) -> RewriteResponse:
        try:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(api_key=api_key)
            completion = await client.chat.completions.create(
                model=model_name,
                temperature=0.3,
                messages=[
                    {"role": "system", "content": REWRITE_SYSTEM_PROMPT},
                    {"role": "user", "content": f"Rewrite respectfully while preserving meaning:\n\n{text}"},
                ],
            )
            rewritten = (completion.choices[0].message.content or "").strip()
            if not rewritten:
                return RewriteResponse(
                    available=False,
                    provider="openai",
                    model=model_name,
                    original_text=text,
                    error="OpenAI returned an empty rewrite response.",
                )
            return RewriteResponse(
                available=True,
                provider="openai",
                model=model_name,
                original_text=text,
                rewritten_text=rewritten,
                explanation="Abusive or hostile phrasing was replaced with constructive, intent-preserving wording.",
            )
        except Exception as exc:
            logger.error("OpenAI rewrite error: %s", exc)
            return RewriteResponse(
                available=False,
                provider="openai",
                model=model_name,
                original_text=text,
                error=f"OpenAI rewrite failed: {exc}",
            )


respectful_rewriter = RespectfulRewriter()
