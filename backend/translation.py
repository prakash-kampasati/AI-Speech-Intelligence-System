"""MyMemory-backed multilingual translation for AI Speech Intelligence System.

Supported language codes: English, Telugu, Hindi, Kannada and Tamil.
The public translate_text() function and its response dictionary are kept
compatible with the existing FastAPI integration.
"""

import os
import re
import time
from typing import List

from deep_translator import MyMemoryTranslator
from deep_translator.exceptions import TooManyRequests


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

# MyMemory accepts RFC 3066-style regional language codes. These are the
# exact codes that were verified in the five-language translation tests.
MYMEMORY_LANGUAGE_CODES = {
    "en": "en-GB",
    "te": "te-IN",
    "hi": "hi-IN",
    "kn": "kn-IN",
    "ta": "ta-IN",
}

# MyMemory's API limit is 500 UTF-8 bytes per source segment. Keep a margin
# below the documented maximum to avoid boundary/encoding issues.
MAX_REQUEST_BYTES = 450

# Small pause between chunk requests to avoid sending a burst of requests.
CHUNK_REQUEST_DELAY_SECONDS = 0.2


# ---------------------------------------------------------------------------
# 2. TRANSLATION ERROR
# ---------------------------------------------------------------------------

class TranslationServiceError(ValueError):
    """Raised when MyMemory cannot complete a translation.

    This inherits from ValueError so the existing FastAPI route's
    ValueError handling can return the STT result with a translation error,
    instead of treating a translation outage as an STT failure.
    """


# ---------------------------------------------------------------------------
# 3. TEXT CHUNKING (MyMemory API: MAX 500 UTF-8 BYTES PER REQUEST)
# ---------------------------------------------------------------------------

def _utf8_size(text: str) -> int:
    """Return the number of UTF-8 bytes in text."""
    return len(text.encode("utf-8"))


def _split_oversized_word(word: str, max_bytes: int) -> List[str]:
    """Split an unusually long unbroken token without breaking UTF-8 chars."""
    pieces = []
    current = ""

    for character in word:
        candidate = current + character
        if current and _utf8_size(candidate) > max_bytes:
            pieces.append(current)
            current = character
        else:
            current = candidate

    if current:
        pieces.append(current)

    return pieces


def _split_long_sentence(sentence: str, max_bytes: int) -> List[str]:
    """Split a sentence at word boundaries, respecting the UTF-8 byte cap."""
    words = sentence.split()
    if not words:
        return []

    chunks = []
    current_words = []
    current_bytes = 0

    for word in words:
        word_parts = (
            _split_oversized_word(word, max_bytes)
            if _utf8_size(word) > max_bytes
            else [word]
        )

        for part in word_parts:
            part_bytes = _utf8_size(part)
            required_bytes = part_bytes + (1 if current_words else 0)

            if current_words and current_bytes + required_bytes > max_bytes:
                chunks.append(" ".join(current_words))
                current_words = [part]
                current_bytes = part_bytes
            else:
                current_words.append(part)
                current_bytes += required_bytes

    if current_words:
        chunks.append(" ".join(current_words))

    return chunks


def _split_paragraph(paragraph: str, max_bytes: int = MAX_REQUEST_BYTES) -> List[str]:
    """Prefer sentence boundaries, then split long sentences at word boundaries."""
    paragraph = paragraph.strip()
    if not paragraph:
        return []

    # Retain punctuation with its sentence. Whitespace between sentences is
    # normalized when translated chunks are reassembled.
    sentences = re.split(r"(?<=[.!?।])\s+", paragraph)
    chunks = []
    current = ""

    for sentence in sentences:
        sentence = sentence.strip()
        if not sentence:
            continue

        sentence_parts = (
            [sentence]
            if _utf8_size(sentence) <= max_bytes
            else _split_long_sentence(sentence, max_bytes)
        )

        for part in sentence_parts:
            candidate = f"{current} {part}".strip() if current else part

            if current and _utf8_size(candidate) > max_bytes:
                chunks.append(current)
                current = part
            else:
                current = candidate

    if current:
        chunks.append(current)

    return chunks


def _split_text(text: str) -> List[str]:
    """Split all text into API-safe chunks while retaining paragraph breaks."""
    chunks = []

    # Keep paragraph boundaries as explicit newline markers, so they can be
    # restored after translating the individual chunks.
    paragraphs = text.splitlines()
    if not paragraphs:
        paragraphs = [text]

    for index, paragraph in enumerate(paragraphs):
        paragraph_chunks = _split_paragraph(paragraph)
        chunks.extend(paragraph_chunks)

        if index < len(paragraphs) - 1:
            chunks.append("\n")

    return chunks


# ---------------------------------------------------------------------------
# 4. MYMEMORY TRANSLATION
# ---------------------------------------------------------------------------

def _get_contact_email():
    """Read the optional MyMemory contact email at request time.

    main.py loads backend/.env after importing this module, so this must be
    read inside the function rather than at module-import time.
    """
    return os.getenv("MYMEMORY_EMAIL", "").strip() or None


def _translate_chunk(
    translator: MyMemoryTranslator,
    chunk: str,
    chunk_number: int,
    total_chunks: int,
) -> str:
    """Translate one API-safe chunk and normalize common service errors."""
    try:
        translated = translator.translate(chunk)

        if not isinstance(translated, str) or not translated.strip():
            raise TranslationServiceError(
                f"MyMemory returned an empty translation for chunk "
                f"{chunk_number} of {total_chunks}."
            )

        return translated.strip()

    except TooManyRequests as error:
        raise TranslationServiceError(
            "MyMemory rate or daily character limit has been reached. "
            "Please try again later."
        ) from error

    except TranslationServiceError:
        raise

    except Exception as error:
        raise TranslationServiceError(
            "MyMemory translation request failed "
            f"({type(error).__name__}). Check the internet connection, "
            "service availability and daily usage limit."
        ) from error


def translate_with_mymemory(
    text: str,
    source_language: str,
    target_language: str,
) -> str:
    """Translate text using MyMemory, splitting long text into safe chunks."""
    if source_language not in MYMEMORY_LANGUAGE_CODES:
        raise ValueError(f"Unsupported source language: {source_language}")

    if target_language not in MYMEMORY_LANGUAGE_CODES:
        raise ValueError(f"Unsupported target language: {target_language}")

    chunks = _split_text(text)
    if not chunks:
        return ""

    # MyMemoryTranslator accepts the optional email keyword. When configured,
    # deep-translator sends it as MyMemory's documented 'de' parameter.
    translator = MyMemoryTranslator(
        source=MYMEMORY_LANGUAGE_CODES[source_language],
        target=MYMEMORY_LANGUAGE_CODES[target_language],
        email=_get_contact_email(),
    )

    translated_parts = []
    actual_request_count = sum(1 for chunk in chunks if chunk != "\n")
    request_number = 0

    for chunk in chunks:
        if chunk == "\n":
            translated_parts.append("\n")
            continue

        request_number += 1
        translated_parts.append(
            _translate_chunk(
                translator=translator,
                chunk=chunk,
                chunk_number=request_number,
                total_chunks=actual_request_count,
            )
        )

        if request_number < actual_request_count:
            time.sleep(CHUNK_REQUEST_DELAY_SECONDS)

    # Newline markers remain separate elements in translated_parts.
    result = ""
    for part in translated_parts:
        if part == "\n":
            result = result.rstrip() + "\n"
        elif result.endswith("\n") or not result:
            result += part
        else:
            result += " " + part

    return result.strip()


# ---------------------------------------------------------------------------
# 5. PUBLIC ROUTER — KEEP THIS INTERFACE STABLE FOR main.py
# ---------------------------------------------------------------------------

def translate_text(
    text: str,
    source_language: str,
    target_language: str,
):
    """Translate text between English, Telugu, Hindi, Kannada and Tamil.

    Returns the same dictionary contract used by the existing FastAPI route:
        translated_text
        source_language
        target_language
        translation_route
        translation_required

    Translation failures raise TranslationServiceError (a ValueError subclass)
    so the existing route can preserve the transcription and report the
    translation failure separately.
    """
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Translation text cannot be empty.")

    if not isinstance(source_language, str) or not isinstance(target_language, str):
        raise ValueError("Source and target language codes must be strings.")

    source_language = source_language.strip().lower()
    target_language = target_language.strip().lower()
    clean_text = text.strip()

    if source_language not in LANGUAGES:
        raise ValueError(f"Unsupported source language: {source_language}")

    if target_language not in LANGUAGES:
        raise ValueError(f"Unsupported target language: {target_language}")

    # No service request is needed when source and target are identical.
    if source_language == target_language:
        return {
            "translated_text": clean_text,
            "source_language": source_language,
            "target_language": target_language,
            "translation_route": [source_language],
            "translation_required": False,
        }

    translated = translate_with_mymemory(
        text=clean_text,
        source_language=source_language,
        target_language=target_language,
    )

    if not translated:
        raise TranslationServiceError("MyMemory returned an empty translation.")

    return {
        "translated_text": translated,
        "source_language": source_language,
        "target_language": target_language,
        "translation_route": [source_language, target_language],
        "translation_required": True,
    }
