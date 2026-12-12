
from pathlib import Path
import tempfile
import wave

import numpy as np
from faster_whisper import WhisperModel
from faster_whisper.audio import decode_audio


# --------------------------------------------------
# 1. MODEL CONFIGURATION
# --------------------------------------------------

WHISPER_MODEL_SIZE = "small"

KOYAL_TELUGU_MODEL_ID = "adalat-ai/koyal-te-120m-1.0-onnx"
KOYAL_HINDI_MODEL_ID = "adalat-ai/koyal-hi-120m-1.0-onnx"
KOYAL_KANNADA_MODEL_ID = "adalat-ai/koyal-kn-120m-1.0-onnx"
AI4BHARAT_TAMIL_MODEL_ID = "OpenVoiceOS/ai4bharat-indicconformer-ta-onnx"

_whisper_model = None
_koyal_telugu_model = None
_koyal_hindi_model = None
_koyal_kannada_model = None
_ai4bharat_tamil_model = None


# --------------------------------------------------
# 2. LOAD MODELS ONLY WHEN REQUIRED
# --------------------------------------------------

def get_whisper_model():
    """Load Faster-Whisper Small once and reuse it."""
    global _whisper_model

    if _whisper_model is None:
        print("Loading Faster-Whisper Small model...")

        _whisper_model = WhisperModel(
            WHISPER_MODEL_SIZE,
            device="cpu",
            compute_type="int8",
        )

        print("Faster-Whisper Small model loaded successfully!")

    return _whisper_model


def get_koyal_telugu_model():
    global _koyal_telugu_model

    if _koyal_telugu_model is None:
        import onnx_asr

        print("Loading Koyal Telugu ONNX INT8 model...")

        _koyal_telugu_model = onnx_asr.load_model(
            KOYAL_TELUGU_MODEL_ID,
            quantization="int8",
        )

        print("Koyal Telugu model loaded successfully!")

    return _koyal_telugu_model


def get_koyal_hindi_model():
    global _koyal_hindi_model

    if _koyal_hindi_model is None:
        import onnx_asr

        print("Loading Koyal Hindi ONNX INT8 model...")

        _koyal_hindi_model = onnx_asr.load_model(
            KOYAL_HINDI_MODEL_ID,
            quantization="int8",
        )

        print("Koyal Hindi model loaded successfully!")

    return _koyal_hindi_model


def get_koyal_kannada_model():
    global _koyal_kannada_model

    if _koyal_kannada_model is None:
        import onnx_asr

        print("Loading Koyal Kannada ONNX INT8 model...")

        _koyal_kannada_model = onnx_asr.load_model(
            KOYAL_KANNADA_MODEL_ID,
            quantization="int8",
        )

        print("Koyal Kannada model loaded successfully!")

    return _koyal_kannada_model


def get_ai4bharat_tamil_model():
    global _ai4bharat_tamil_model

    if _ai4bharat_tamil_model is None:
        import onnx_asr

        print("Loading AI4Bharat IndicConformer Tamil ONNX FP32 model...")

        # INT8 previously failed on this machine with
        # ConvInteger NOT_IMPLEMENTED.
        # Keep the tested FP32 model.
        _ai4bharat_tamil_model = onnx_asr.load_model(
            AI4BHARAT_TAMIL_MODEL_ID
        )

        print("AI4Bharat Tamil FP32 model loaded successfully!")

    return _ai4bharat_tamil_model


# --------------------------------------------------
# 3. AUDIO VALIDATION
# --------------------------------------------------

SUPPORTED_FORMATS = {
    ".mp3",
    ".wav",
    ".m4a",
    ".aac",
    ".ogg",
}


def validate_audio(audio_path):
    audio_file = Path(audio_path)

    if not audio_file.is_file():
        raise FileNotFoundError(
            f"Audio file not found: {audio_file}"
        )

    if audio_file.suffix.lower() not in SUPPORTED_FORMATS:
        raise ValueError("Unsupported audio format")

    if audio_file.stat().st_size == 0:
        raise ValueError("Uploaded audio file is empty.")

    return audio_file


# --------------------------------------------------
# 4. CONVERT AUDIO FOR NATIVE ASR MODELS
# --------------------------------------------------

def recognize_native_audio(model, audio_file):
    """
    Convert uploaded audio into mono, 16 kHz,
    16-bit PCM WAV before native ASR recognition.
    """

    print("Converting audio to 16 kHz mono WAV for native ASR...")

    audio = decode_audio(
        str(audio_file),
        sampling_rate=16000,
    )

    if audio is None or len(audio) == 0:
        raise ValueError(
            "Audio conversion produced empty audio."
        )

    audio = np.asarray(audio, dtype=np.float32)
    audio = np.nan_to_num(audio)
    audio = np.clip(audio, -1.0, 1.0)

    pcm_audio = (audio * 32767).astype("<i2")

    with tempfile.TemporaryDirectory(
        prefix="native_asr_"
    ) as temp_dir:

        wav_path = Path(temp_dir) / "converted_audio.wav"

        with wave.open(str(wav_path), "wb") as wav_file:
            wav_file.setnchannels(1)
            wav_file.setsampwidth(2)
            wav_file.setframerate(16000)
            wav_file.writeframes(pcm_audio.tobytes())

        print(
            "Audio converted successfully. "
            "Running native ASR..."
        )

        recognized_segments = model.recognize(
            str(wav_path),
            channel="mean",
        )

        # Consume lazy results before the temporary WAV is deleted.
        if not isinstance(recognized_segments, str):
            recognized_segments = list(recognized_segments)

        return recognized_segments


# --------------------------------------------------
# 5. COMMON TRANSCRIPTION RESULT PROCESSOR
# --------------------------------------------------

def process_native_segments(
    recognized_segments,
    language_code,
    model_name,
):
    if isinstance(recognized_segments, str):
        transcription = recognized_segments.strip()

        text_parts = (
            [transcription]
            if transcription
            else []
        )

    else:
        text_parts = []

        for segment in recognized_segments:
            segment_text = (
                segment.text
                if hasattr(segment, "text")
                else str(segment)
            ).strip()

            if segment_text:
                text_parts.append(segment_text)

        transcription = " ".join(text_parts).strip()

    return {
        "detected_language": language_code,
        "language_probability": None,
        "transcription": transcription,
        "segments": [
            {"text": text}
            for text in text_parts
        ],
        "stt_model": model_name,
    }


# --------------------------------------------------
# 6. KOYAL TRANSCRIPTION HELPER
# --------------------------------------------------

def transcribe_with_koyal(
    model,
    audio_file,
    language_code,
    model_name,
):
    print(
        f"Transcribing {language_code} audio with Koyal..."
    )

    recognized_segments = recognize_native_audio(
        model,
        audio_file,
    )

    return process_native_segments(
        recognized_segments,
        language_code,
        model_name,
    )


# --------------------------------------------------
# 7. AI4BHARAT TAMIL TRANSCRIPTION
# --------------------------------------------------

def transcribe_tamil(audio_file):
    model = get_ai4bharat_tamil_model()

    print(
        "Transcribing Tamil audio with AI4Bharat IndicConformer..."
    )

    recognized_segments = recognize_native_audio(
        model,
        audio_file,
    )

    return process_native_segments(
        recognized_segments,
        "ta",
        "AI4Bharat IndicConformer Tamil ONNX FP32",
    )


# --------------------------------------------------
# 8. LANGUAGE-SPECIFIC TRANSCRIPTION FUNCTIONS
# --------------------------------------------------

def transcribe_telugu(audio_file):
    return transcribe_with_koyal(
        model=get_koyal_telugu_model(),
        audio_file=audio_file,
        language_code="te",
        model_name="Koyal Telugu 120M ONNX INT8",
    )


def transcribe_hindi(audio_file):
    return transcribe_with_koyal(
        model=get_koyal_hindi_model(),
        audio_file=audio_file,
        language_code="hi",
        model_name="Koyal Hindi 120M ONNX INT8",
    )


def transcribe_kannada(audio_file):
    return transcribe_with_koyal(
        model=get_koyal_kannada_model(),
        audio_file=audio_file,
        language_code="kn",
        model_name="Koyal Kannada 120M ONNX INT8",
    )


# --------------------------------------------------
# 9. FASTER-WHISPER TRANSCRIPTION
# --------------------------------------------------

def transcribe_with_whisper(audio_file, language=None):
    model = get_whisper_model()

    print("Processing audio with Faster-Whisper Small...")

    segments, info = model.transcribe(
        str(audio_file),
        task="transcribe",
        language=language,
        beam_size=5,
    )

    # Consume generator so transcription is executed.
    segments = list(segments)

    transcription = " ".join(
        segment.text.strip()
        for segment in segments
    ).strip()

    return {
        "detected_language": info.language,
        "language_probability": round(
            info.language_probability,
            4,
        ),
        "transcription": transcription,
        "segments": [
            {
                "start": round(segment.start, 2),
                "end": round(segment.end, 2),
                "text": segment.text.strip(),
            }
            for segment in segments
        ],
        "stt_model": "Faster-Whisper Small",
    }


# --------------------------------------------------
# 10. AUTOMATIC LANGUAGE DETECTION + MODEL ROUTING
# --------------------------------------------------

NATIVE_MODEL_LANGUAGES = {
    "te",
    "hi",
    "kn",
    "ta",
}


def transcribe_audio(audio_path, source_language="auto"):
    """
    Transcribe using the configured model for the
    detected or explicitly selected language.

    Explicit language selection:
        te -> Koyal Telugu INT8
        hi -> Koyal Hindi INT8
        kn -> Koyal Kannada INT8
        ta -> AI4Bharat IndicConformer Tamil FP32
        en -> Faster-Whisper Small

    Auto mode:
        1. Faster-Whisper Small detects the language.
        2. Telugu, Hindi, Kannada and Tamil are routed
           to their respective native ASR models.
        3. English and other languages use Whisper output.
    """

    audio_file = validate_audio(audio_path)

    selected_language = (
        source_language or "auto"
    ).strip().lower()

    language_aliases = {
        "telugu": "te",
        "hindi": "hi",
        "kannada": "kn",
        "tamil": "ta",
        "english": "en",
        "eng": "en",
    }

    selected_language = language_aliases.get(
        selected_language,
        selected_language,
    )

    # Explicitly selected language: route directly.
    if selected_language == "te":
        return transcribe_telugu(audio_file)

    if selected_language == "hi":
        return transcribe_hindi(audio_file)

    if selected_language == "kn":
        return transcribe_kannada(audio_file)

    if selected_language == "ta":
        return transcribe_tamil(audio_file)

    if selected_language not in {"", "auto", "en"}:
        return transcribe_with_whisper(audio_file)

    if selected_language == "en":
        return transcribe_with_whisper(
            audio_file,
            language="en",
        )

    # Auto mode: detect spoken language first.
    print(
        "Auto-detecting source language "
        "with Faster-Whisper Small..."
    )

    detection_result = transcribe_with_whisper(
        audio_file
    )

    detected_language = detection_result[
        "detected_language"
    ]

    native_routes = {
        "te": transcribe_telugu,
        "hi": transcribe_hindi,
        "kn": transcribe_kannada,
        "ta": transcribe_tamil,
    }

    if detected_language in native_routes:
        print(
            f"Detected language '{detected_language}'. "
            "Routing to its native ASR model..."
        )

        native_result = native_routes[
            detected_language
        ](audio_file)

        # Preserve Faster-Whisper detection confidence.
        native_result["language_probability"] = (
            detection_result["language_probability"]
        )

        native_result["language_detection_model"] = (
            "Faster-Whisper Small"
        )

        return native_result

    print(
        f"Detected language '{detected_language}'. "
        "Keeping Faster-Whisper Small transcription."
    )

    detection_result["language_detection_model"] = (
        "Faster-Whisper Small"
    )

    return detection_result
