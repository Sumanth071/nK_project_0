import logging
from app.config import get_settings
from app.models.schemas import RewriteResponse

logger = logging.getLogger(__name__)

REWRITE_SYSTEM_PROMPT = (
    "You are SafeText AI's respectful communication assistant. "
    "Rewrite the user's message so that it preserves the original core meaning, facts, and intent, "
    "while completely removing profanity, insults, threats, hate speech, or aggressive phrasing. "
    "Keep the tone natural, constructive, and polite. Return ONLY the rewritten message text without quotes or commentary."
)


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
            if not settings.GEMINI_API_KEY:
                return RewriteResponse(
                    available=False,
                    provider="gemini",
                    original_text=original_text,
                    error="Generative AI rewriting unavailable: GEMINI_API_KEY is not configured in backend/.env.",
                )
            return await self._rewrite_gemini(original_text, settings.GEMINI_API_KEY, settings.GEMINI_MODEL)

        if provider == "openai":
            if not settings.OPENAI_API_KEY:
                return RewriteResponse(
                    available=False,
                    provider="openai",
                    original_text=original_text,
                    error="Generative AI rewriting unavailable: OPENAI_API_KEY is not configured in backend/.env.",
                )
            return await self._rewrite_openai(original_text, settings.OPENAI_API_KEY, settings.OPENAI_MODEL)

        return RewriteResponse(
            available=False,
            provider=provider,
            original_text=original_text,
            error=f"Unsupported LLM_PROVIDER '{provider}'. Configure 'gemini' or 'openai'.",
        )

    async def _rewrite_gemini(self, text: str, api_key: str, model_name: str) -> RewriteResponse:
        try:
            from google import genai
            from google.genai import types

            client = genai.Client(api_key=api_key)
            response = await client.aio.models.generate_content(
                model=model_name,
                contents=f"Rewrite respectfully while preserving meaning:\n\n{text}",
                config=types.GenerateContentConfig(
                    system_instruction=REWRITE_SYSTEM_PROMPT,
                    temperature=0.3,
                ),
            )
            rewritten = (response.text or "").strip()
            if not rewritten:
                return RewriteResponse(
                    available=False,
                    provider="gemini",
                    model=model_name,
                    original_text=text,
                    error="Gemini returned an empty rewrite response.",
                )
            return RewriteResponse(
                available=True,
                provider="gemini",
                model=model_name,
                original_text=text,
                rewritten_text=rewritten,
                explanation="Abusive or hostile phrasing was replaced with constructive, intent-preserving wording.",
            )
        except Exception as exc:
            logger.error("Gemini rewrite error: %s", exc)
            return RewriteResponse(
                available=False,
                provider="gemini",
                model=model_name,
                original_text=text,
                error=f"Gemini rewrite failed: {exc}",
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
