import re
from typing import Optional
from app.models.schemas import LanguageDetectionOut

DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")
TELUGU_RE = re.compile(r"[\u0C00-\u0C7F]")
LATIN_RE = re.compile(r"[A-Za-z]")

# Common Romanized Hindi & Telugu function/conversational tokens for transparent code-mix detection
ROMANIZED_HI_MARKERS = {
    "kya", "hai", "hain", "nahi", "nhi", "bhai", "yaar", "tum", "tera", "mera",
    "karo", "kaise", "kyu", "kyun", "acha", "theek", "bakwas", "pagal", "bewakoof",
    "chup", "matlab", "batao", "samjhe",
}
ROMANIZED_TE_MARKERS = {
    "enti", "nuvvu", "nenu", "cheppu", "ledhu", "ledu", "kadhu", "kadu", "babu",
    "anna", "mava", "bagundi", "chala", "enduku", "ikkada", "akkada", "emiti",
}

DETOXIFY_MULTILINGUAL_LANGS = {"en", "fr", "es", "it", "pt", "tr", "ru"}


def detect_language(
    text: str,
    hint: Optional[str] = "auto",
    detoxify_model_type: str = "original",
) -> LanguageDetectionOut:
    """Detect script/language honestly and document model support boundaries."""
    has_hi = bool(DEVANAGARI_RE.search(text))
    has_te = bool(TELUGU_RE.search(text))
    has_en = bool(LATIN_RE.search(text))

    words = set(re.findall(r"[a-zA-Z]+", text.lower()))
    roman_hi_hits = words & ROMANIZED_HI_MARKERS
    roman_te_hits = words & ROMANIZED_TE_MARKERS

    detected_code = "en"
    detected_name = "English"
    is_code_mixed = False

    if has_hi and has_en:
        detected_code = "hi-en"
        detected_name = "Hindi-English (Code-Mixed)"
        is_code_mixed = True
    elif has_te and has_en:
        detected_code = "te-en"
        detected_name = "Telugu-English (Code-Mixed)"
        is_code_mixed = True
    elif has_hi:
        detected_code = "hi"
        detected_name = "Hindi"
    elif has_te:
        detected_code = "te"
        detected_name = "Telugu"
    elif roman_hi_hits:
        detected_code = "hi-Latn"
        detected_name = "Hinglish (Romanized Hindi-English)"
        is_code_mixed = True
    elif roman_te_hits:
        detected_code = "te-Latn"
        detected_name = "Tenglish (Romanized Telugu-English)"
        is_code_mixed = True
    elif hint and hint != "auto":
        hint_map = {"en": "English", "hi": "Hindi", "te": "Telugu"}
        detected_code = hint
        detected_name = hint_map.get(hint, hint.upper())

    if detoxify_model_type == "multilingual":
        natively_supported = detected_code in DETOXIFY_MULTILINGUAL_LANGS
    else:
        natively_supported = detected_code == "en"

    if natively_supported:
        notes = f"Natively supported by Detoxify ({detoxify_model_type})."
    else:
        notes = (
            f"Detected {detected_name}. Active Detoxify ({detoxify_model_type}) model is primarily "
            "calibrated for English/supported Latin languages; human moderator review is recommended "
            "for Indic scripts or code-mixed text."
        )

    return LanguageDetectionOut(
        detected_code=detected_code,
        detected_name=detected_name,
        is_code_mixed=is_code_mixed,
        model_natively_supported=natively_supported,
        notes=notes,
    )
