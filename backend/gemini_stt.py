
import os
from pathlib import Path

from google import genai


# --------------------------------------------------
# 1. GEMINI CONFIGURATION
# --------------------------------------------------

GEMINI_MODEL = "gemini-transcribe-1"

SUPPORTED_LANGUAGES = {
    "te": "te-IN",
    "telugu": "te-IN",
    "te-in": "te-IN",

    "hi": "hi-IN",
    "hindi": "hi-IN",
    "hi-in": "hi-IN",

    "kn": "kn-IN",
    "kannada": "kn-IN",
    "kn-in": "kn-IN",

    "ta": "ta-IN",
    "tamil": "ta-IN",
    "ta-in": "ta-IN",

    "en": "en-IN",
    "eng": "en-IN",
    "english": "en-IN",
    "en-in": "en-IN",
}

SUPPORTED_AUDIO_FORMATS = {
    ".mp3",
    ".wav",
    ".m4a",
    ".aac",
    ".ogg",
}


# --------------------------------------------------
# 2. LANGUAGE NORMALIZATION
# --------------------------------------------------

def normalize_language(language_code):

    if not language_code:
        return "auto"

    code = str(language_code).lower().strip()

    aliases = {
        "te-in": "te",
        "hi-in": "hi",
        "kn-in": "kn",
        "ta-in": "ta",
        "en-in": "en",
        "en-us": "en",
        "en-gb": "en",
    }

    return aliases.get(code, code.split("-")[0])


# --------------------------------------------------
# 3. DETECT LANGUAGE FROM TRANSCRIPTION TEXT
# --------------------------------------------------

def detect_language_from_text(text):

    if not text:
        return "auto"

    counts = {
        "te": 0,
        "hi": 0,
        "kn": 0,
        "ta": 0,
        "en": 0,
    }

    for character in text:

        code_point = ord(character)

        if 0x0C00 <= code_point <= 0x0C7F:
            counts["te"] += 1

        elif 0x0900 <= code_point <= 0x097F:
            counts["hi"] += 1

        elif 0x0C80 <= code_point <= 0x0CFF:
            counts["kn"] += 1

        elif 0x0B80 <= code_point <= 0x0BFF:
            counts["ta"] += 1

        elif (
            0x0041 <= code_point <= 0x005A
            or 0x0061 <= code_point <= 0x007A
        ):
            counts["en"] += 1

    detected = max(counts, key=counts.get)

    if counts[detected] == 0:
        return "auto"

    return detected


# --------------------------------------------------
# 4. EXTRACT LANGUAGE FROM GEMINI RESPONSE
# --------------------------------------------------

def extract_language_from_response(response):

    for step in getattr(response, "steps", []) or []:

        for content in getattr(step, "content", []) or []:

            for annotation in getattr(
                content,
                "annotations",
                []
            ) or []:

                if getattr(annotation, "type", None) == "word_info":

                    language_code = getattr(
                        annotation,
                        "language_code",
                        None
                    )

                    if language_code:
                        return normalize_language(language_code)

    return "auto"


# --------------------------------------------------
# 5. GEMINI SPEECH-TO-TEXT
# --------------------------------------------------

def transcribe_audio_gemini(
    audio_path,
    source_language="auto"
):

    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise RuntimeError(
            "GEMINI_API_KEY is not configured."
        )

    audio_path = Path(audio_path)

    if not audio_path.exists():
        raise FileNotFoundError(
            "Uploaded audio file was not found."
        )

    extension = audio_path.suffix.lower()

    if extension not in SUPPORTED_AUDIO_FORMATS:
        raise ValueError(
            "Unsupported audio format. "
            "Use MP3, WAV, M4A, AAC or OGG."
        )

    requested_language = (
        source_language or "auto"
    ).lower().strip()

    if requested_language == "auto":

        language_codes = []

    else:

        language_hint = SUPPORTED_LANGUAGES.get(
            requested_language
        )

        if not language_hint:
            raise ValueError(
                f"Unsupported source language: {source_language}"
            )

        language_codes = [language_hint]

    client = genai.Client(
        api_key=api_key,
        http_options={
            "api_version": "v1beta"
        }
    )

    uploaded_file = None

    try:

        # Upload audio to Gemini.
        uploaded_file = client.files.upload(
            file=str(audio_path)
        )

        if not getattr(uploaded_file, "uri", None):
            raise RuntimeError(
                "Gemini audio upload did not return a file URI."
            )

        mime_type = (
            getattr(uploaded_file, "mime_type", None)
            or "application/octet-stream"
        )

        # Request transcription.
        response = client.interactions.create(
            model=GEMINI_MODEL,

            input=[
                {
                    "type": "audio",
                    "uri": uploaded_file.uri,
                    "mime_type": mime_type,
                }
            ],

            generation_config={
                "transcription_config": {
                    "language_codes": language_codes
                }
            }
        )

        transcription = (
            getattr(response, "output_text", None) or ""
        ).strip()

        if not transcription:
            raise RuntimeError(
                "Gemini returned an empty transcription."
            )

        # Get detected language.
        detected_language = extract_language_from_response(
            response
        )

        if detected_language == "auto":

            if language_codes:

                detected_language = normalize_language(
                    language_codes[0]
                )

            else:

                detected_language = detect_language_from_text(
                    transcription
                )

        return {
            "detected_language": detected_language,
            "language_probability": None,
            "transcription": transcription,
            "segments": [
                {
                    "text": transcription
                }
            ],
            "stt_model": GEMINI_MODEL,
            "language_detection_model": GEMINI_MODEL,
        }

    finally:

        # Delete temporary audio from Gemini.
        if uploaded_file is not None:

            uploaded_file_name = getattr(
                uploaded_file,
                "name",
                None
            )

            if uploaded_file_name:

                try:

                    client.files.delete(
                        name=uploaded_file_name
                    )

                except Exception as cleanup_error:

                    print(
                        "Gemini file cleanup warning:",
                        cleanup_error
                    )
