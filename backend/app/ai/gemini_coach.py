import json
import logging
import re
from typing import Any, Dict, Optional

from app.ai.rewriter import _gemini_candidate_models, _gemini_moderation_safety_settings
from app.config import get_settings
from app.models.schemas import AICoachOut

logger = logging.getLogger(__name__)

COACH_SYSTEM_PROMPT = """You are SafeText AI's empathetic communication & moderation coach.
Given a user message (or image OCR text), its detected toxicity scores, and policy decision, return a concise, deeply helpful JSON analysis for humans:
1. "intent_analysis": 1-2 sentences explaining the speaker's likely real intent or frustration and why the phrasing triggered (or passed) safety rules.
2. "tone_nuance": 1 sentence noting tone, sarcasm, workplace sensitivity, or multilingual/code-mix context.
3. "constructive_tip": 1 practical sentence on how to communicate the point clearly without causing harm.
4. "suggested_rewrite": A natural, respectful rewrite preserving the core meaning (or "" if the original message is already completely safe and polite).

Return ONLY valid JSON:
{
  "intent_analysis": "",
  "tone_nuance": "",
  "constructive_tip": "",
  "suggested_rewrite": ""
}"""


def _extract_json(raw: str) -> Optional[Dict[str, Any]]:
    cleaned = (raw or "").strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    cleaned = cleaned.strip()
    if not cleaned.startswith("{"):
        m = re.search(r"\{[\s\S]*\}", cleaned)
        if m:
            cleaned = m.group(0)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        return None


class GeminiCoach:
    """Provides dynamic contextual explanation and communication coaching via Gemini or OpenAI."""

    async def analyze_context(
        self,
        text: str,
        decision: str,
        top_category: str,
        scores: Dict[str, float],
        language_name: str = "English",
    ) -> AICoachOut:
        settings = get_settings()
        provider = settings.LLM_PROVIDER.lower().strip()

        if provider == "none":
            return AICoachOut(
                available=False,
                provider="none",
                error="Gemini AI Coach is disabled (LLM_PROVIDER=none).",
            )

        user_prompt = (
            f"Language detected: {language_name}\n"
            f"Policy verdict: {decision} (top dimension: {top_category}, "
            f"score: {round(float(scores.get(top_category, 0.0)) * 100, 1)}%)\n"
            f"Message:\n{text}"
        )

        if provider == "gemini":
            api_key = (settings.GEMINI_API_KEY or "").strip()
            if not api_key:
                return AICoachOut(
                    available=False,
                    provider="gemini",
                    error="Gemini AI Coach unavailable: GEMINI_API_KEY is not configured.",
                )
            return await self._coach_gemini(user_prompt, api_key, settings.GEMINI_MODEL)

        if provider == "openai":
            api_key = (settings.OPENAI_API_KEY or "").strip()
            if not api_key:
                return AICoachOut(
                    available=False,
                    provider="openai",
                    error="AI Coach unavailable: OPENAI_API_KEY is not configured.",
                )
            return await self._coach_openai(user_prompt, api_key, settings.OPENAI_MODEL)

        return AICoachOut(
            available=False,
            provider=provider,
            error=f"Unsupported LLM_PROVIDER '{provider}'.",
        )

    async def _coach_gemini(self, prompt: str, api_key: str, model_name: str) -> AICoachOut:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        safety_settings = _gemini_moderation_safety_settings(types)
        last_error = "Gemini returned an empty coach response."

        for candidate_model in _gemini_candidate_models(model_name):
            try:
                response = await client.aio.models.generate_content(
                    model=candidate_model,
                    contents=prompt,
                    config=types.GenerateContentConfig(
                        system_instruction=COACH_SYSTEM_PROMPT,
                        temperature=0.25,
                        response_mime_type="application/json",
                        safety_settings=safety_settings,
                    ),
                )
                parsed = _extract_json(getattr(response, "text", "") or "")
                if parsed:
                    return AICoachOut(
                        available=True,
                        provider="gemini",
                        model=candidate_model,
                        intent_analysis=str(parsed.get("intent_analysis") or "").strip(),
                        tone_nuance=str(parsed.get("tone_nuance") or "").strip(),
                        constructive_tip=str(parsed.get("constructive_tip") or "").strip(),
                        suggested_rewrite=str(parsed.get("suggested_rewrite") or "").strip() or None,
                    )
                last_error = f"Gemini ({candidate_model}) returned invalid JSON."
            except Exception as exc:
                last_error = f"Gemini coach failed ({candidate_model}): {exc}"
                logger.warning("Gemini coach failed on %s: %s", candidate_model, exc)
                err_lower = str(exc).lower()
                if "api_key_invalid" in err_lower or "api key not valid" in err_lower or "401" in err_lower:
                    break

        return AICoachOut(
            available=False,
            provider="gemini",
            model=model_name,
            error=last_error,
        )

    async def _coach_openai(self, prompt: str, api_key: str, model_name: str) -> AICoachOut:
        try:
            from openai import AsyncOpenAI

            client = AsyncOpenAI(api_key=api_key)
            completion = await client.chat.completions.create(
                model=model_name,
                temperature=0.25,
                response_format={"type": "json_object"},
                messages=[
                    {"role": "system", "content": COACH_SYSTEM_PROMPT},
                    {"role": "user", "content": prompt},
                ],
            )
            parsed = _extract_json((completion.choices[0].message.content or "").strip())
            if not parsed:
                return AICoachOut(
                    available=False,
                    provider="openai",
                    model=model_name,
                    error="OpenAI returned invalid JSON for AI Coach.",
                )
            return AICoachOut(
                available=True,
                provider="openai",
                model=model_name,
                intent_analysis=str(parsed.get("intent_analysis") or "").strip(),
                tone_nuance=str(parsed.get("tone_nuance") or "").strip(),
                constructive_tip=str(parsed.get("constructive_tip") or "").strip(),
                suggested_rewrite=str(parsed.get("suggested_rewrite") or "").strip() or None,
            )
        except Exception as exc:
            return AICoachOut(
                available=False,
                provider="openai",
                model=model_name,
                error=f"OpenAI coach failed: {exc}",
            )


gemini_coach = GeminiCoach()
