
"""
Gemini-backed multilingual translation for AI Speech Intelligence System.

Supported languages:
English, Telugu, Hindi, Kannada and Tamil.

Keeps the existing translate_text() interface and response dictionary
compatible with the FastAPI integration in main.py.
"""

import os

from google import genai


# ---------------------------------------------------------------------------
# 1. SUPPORTED LANGUAGES
# ---------------------------------------------------------------------------

LANGUAGES = {
    "en": "English",
    "te": "Telugu",
    "hi": "Hindi",
    "kn": "Kannada",
    "ta": "Tamil",
}

# Use a separate text-capable Gemini model for translation.
# This can be overridden through the environment variable.
GEMINI_TRANSLATION_MODEL = os.getenv(
    "GEMINI_TRANSLATION_MODEL",
    "gemini-3.5-flash-lite"
).strip()


# ---------------------------------------------------------------------------
# 2. TRANSLATION ERROR
# ---------------------------------------------------------------------------

class TranslationServiceError(ValueError):
    """
    Raised when Gemini cannot complete a translation.

    Inherits from ValueError to remain compatible with the existing
    FastAPI exception handling in main.py.
    """


# ---------------------------------------------------------------------------
# 3. GEMINI CLIENT
# ---------------------------------------------------------------------------

def _get_gemini_client():
    """
    Create the Gemini client using the existing GEMINI_API_KEY.

    The key is read at request time so environment configuration
    loaded by main.py is available.
    """

    api_key = os.getenv("GEMINI_API_KEY", "").strip()

    if not api_key:
        raise TranslationServiceError(
            "GEMINI_API_KEY is not configured on the backend."
        )

    try:
        return genai.Client(
            api_key=api_key,
            http_options={
                "api_version": "v1beta"
            }
        )

    except Exception as error:
        raise TranslationServiceError(
            "Could not initialize Gemini translation client "
            f"({type(error).__name__})."
        ) from error


# ---------------------------------------------------------------------------
# 4. GEMINI TRANSLATION
# ---------------------------------------------------------------------------

def translate_with_gemini(
    text: str,
    source_language: str,
    target_language: str,
) -> str:
    """
    Translate text using Gemini.

    The model receives the complete text in one request.
    It is instructed to return only the translated text.
    """

    if source_language not in LANGUAGES:
        raise ValueError(
            f"Unsupported source language: {source_language}"
        )

    if target_language not in LANGUAGES:
        raise ValueError(
            f"Unsupported target language: {target_language}"
        )

    if not isinstance(text, str) or not text.strip():
        raise ValueError("Translation text cannot be empty.")

    source_name = LANGUAGES[source_language]
    target_name = LANGUAGES[target_language]

    prompt = f"""
You are a professional multilingual translation engine.

Translate the following text from {source_name} to {target_name}.

STRICT INSTRUCTIONS:
1. Return only the translated text.
2. Do not explain the translation.
3. Do not add introductions or conclusions.
4. Preserve the original meaning accurately.
5. Preserve names, numbers and technical terms.
6. Preserve punctuation and paragraph structure where possible.
7. Do not summarize or omit any information.
8. If the input is already in {target_name}, return it unchanged.

TEXT TO TRANSLATE:

{text}
""".strip()

    try:
        client = _get_gemini_client()

        response = client.models.generate_content(
            model=GEMINI_TRANSLATION_MODEL,
            contents=prompt,
            config={
                "temperature": 0.1,
                "max_output_tokens": 4096,
            },
        )

        translated_text = response.text

        if not isinstance(translated_text, str):
            raise TranslationServiceError(
                "Gemini returned no translation text."
            )

        translated_text = translated_text.strip()

        if not translated_text:
            raise TranslationServiceError(
                "Gemini returned an empty translation."
            )

        return translated_text

    except TranslationServiceError:
        raise

    except Exception as error:
        print(
            f"GEMINI TRANSLATION FAILURE | "
            f"Model: {GEMINI_TRANSLATION_MODEL} | "
            f"Error type: {type(error).__name__} | "
            f"Details: {error}",
            flush=True
        )

        raise TranslationServiceError(
            "Gemini translation request failed "
            f"({type(error).__name__}): {error}"
        ) from error


# ---------------------------------------------------------------------------
# 5. PUBLIC TRANSLATION ROUTER
# ---------------------------------------------------------------------------

def translate_text(
    text: str,
    source_language: str,
    target_language: str,
):
    """
    Translate between English, Telugu, Hindi, Kannada and Tamil.

    Response dictionary remains compatible with main.py:

        translated_text
        source_language
        target_language
        translation_route
        translation_required
    """

    if not isinstance(text, str) or not text.strip():
        raise ValueError("Translation text cannot be empty.")

    if (
        not isinstance(source_language, str)
        or not isinstance(target_language, str)
    ):
        raise ValueError(
            "Source and target language codes must be strings."
        )

    source_language = source_language.strip().lower()
    target_language = target_language.strip().lower()

    clean_text = text.strip()

    if source_language not in LANGUAGES:
        raise ValueError(
            f"Unsupported source language: {source_language}"
        )

    if target_language not in LANGUAGES:
        raise ValueError(
            f"Unsupported target language: {target_language}"
        )

    # No API request is necessary for identical languages.
    if source_language == target_language:
        return {
            "translated_text": clean_text,
            "source_language": source_language,
            "target_language": target_language,
            "translation_route": [source_language],
            "translation_required": False,
        }

    translated = translate_with_gemini(
        text=clean_text,
        source_language=source_language,
        target_language=target_language,
    )

    if not translated:
        raise TranslationServiceError(
            "Gemini returned an empty translation."
        )

    return {
        "translated_text": translated,
        "source_language": source_language,
        "target_language": target_language,
        "translation_route": [
            source_language,
            target_language
        ],
        "translation_required": True,
    }