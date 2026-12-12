
from pathlib import Path
import wave

from piper import PiperVoice

# 1. Define the Telugu voice model
model_path = Path("models/tts/te_IN-maya-medium.onnx")

# 2. Define the generated audio location
output_path = Path("tts_test_te.wav")

# 3. Check whether the voice model exists
if not model_path.exists():
    raise FileNotFoundError(f"Model not found: {model_path}")

# 4. Load Piper voice
print("Loading Telugu voice model...")

voice = PiperVoice.load(str(model_path))

# 5. Input text
text = "హలో, నా పేరు ప్రకాష్. నేను కృత్రిమ మేధస్సు ఆధారిత ప్రసంగ గుర్తింపు వ్యవస్థను పరీక్షిస్తున్నాను."

# 6. Generate speech and save as WAV
print("Generating speech...")

with wave.open(str(output_path), "wb") as wav_file:
    voice.synthesize_wav(text, wav_file)

print(f"Speech generated successfully: {output_path}")
