
from edge_tts import Communicate


# --------------------------------------------------
# 1. AVAILABLE EDGE TTS VOICES
# --------------------------------------------------

VOICE_MODELS = {
    "en": {
        "male": "en-US-AndrewNeural",
        "female": "en-US-AriaNeural",
    },
    "te": {
        "male": "te-IN-MohanNeural",
        "female": "te-IN-ShrutiNeural",
    },
    "hi": {
        "male": "hi-IN-MadhurNeural",
        "female": "hi-IN-SwaraNeural",
    },
    "kn": {
        "male": "kn-IN-GaganNeural",
        "female": "kn-IN-SapnaNeural",
    },
    "ta": {
        "male": "ta-IN-ValluvarNeural",
        "female": "ta-IN-PallaviNeural",
    },
}


# --------------------------------------------------
# 2. GENERATE MP3 AUDIO
# --------------------------------------------------

async def synthesize_text(
    text: str,
    language: str,
    gender: str = "female"
) -> bytes:

    text = text.strip()
    language = language.lower().strip()
    gender = gender.lower().strip()

    if not text:
        raise ValueError("Text cannot be empty")

    if len(text) > 5000:
        raise ValueError("Text cannot exceed 5000 characters")

    if language not in VOICE_MODELS:
        raise ValueError(
            f"Unsupported TTS language: {language}"
        )

    if gender not in ("male", "female"):
        raise ValueError(
            "Voice gender must be male or female"
        )

    # Select voice
    voice = VOICE_MODELS[language][gender]

    # Initialize Edge TTS
    communicate = Communicate(
        text=text,
        voice=voice
    )

    # Collect generated MP3 audio
    audio_buffer = bytearray()

    async for chunk in communicate.stream():

        if chunk["type"] == "audio":
            audio_buffer.extend(chunk["data"])

    if not audio_buffer:
        raise RuntimeError(
            "Edge TTS did not generate any audio."
        )

    return bytes(audio_buffer)
