
from io import BytesIO
from pathlib import Path
from threading import Lock
from uuid import uuid4

from fastapi import (
    APIRouter,
    HTTPException,
    Depends
)
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from tts_service import synthesize_text
from database import get_db_connection
from auth import get_current_user
from fastapi.responses import StreamingResponse, FileResponse

# --------------------------------------------------
# 1. INITIALIZE ROUTER AND STORAGE
# --------------------------------------------------

router = APIRouter(
    prefix="/api/tts",
    tags=["Text-to-Speech"]
)

BACKEND_DIR = Path(__file__).resolve().parent

AUDIO_DIR = BACKEND_DIR / "generated_audio"
print("TTS AUDIO SAVE LOCATION:", AUDIO_DIR.resolve(), flush=True)
print("TTS AUDIO SAVE LOCATION:", AUDIO_DIR.resolve())

AUDIO_DIR.mkdir(
    parents=True,
    exist_ok=True
)

storage_lock = Lock()


# --------------------------------------------------
# 2. REQUEST MODEL
# --------------------------------------------------

class TTSRequest(BaseModel):

    text: str = Field(
        min_length=1,
        max_length=5000
    )

    language: str = Field(
        pattern="^(te|en|hi|kn|ta)$"
    )

    gender: str = Field(
        default="female",
        pattern="^(male|female)$"
    )


# --------------------------------------------------
# 3. GENERATE SPEECH AND SAVE HISTORY
# --------------------------------------------------

@router.post("/generate")
async def generate_speech(
    request: TTSRequest,
    current_user: dict = Depends(get_current_user)
):

    db = None
    cursor = None
    audio_path = None

    try:

        # 1. Generate MP3 audio using Edge TTS
        audio_data = await synthesize_text(
            text=request.text,
            language=request.language,
            gender=request.gender
        )

        # 2. Create a unique MP3 filename
        audio_filename = f"{uuid4().hex}.mp3"

        audio_path = AUDIO_DIR / audio_filename

        # 3. Save generated MP3 audio locally
        with storage_lock:

            audio_path.write_bytes(audio_data)

        # 4. Connect to MySQL
        db = get_db_connection()
        cursor = db.cursor()

        # 5. Save TTS activity in speech_history
        cursor.execute(
            """
            INSERT INTO speech_history (
                user_id,
                activity_type,
                input_text,
                output_text,
                source_language,
                target_language,
                audio_filename
            )
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                current_user["id"],
                "TTS",
                request.text.strip(),
                None,
                None,
                request.language,
                audio_filename
            )
        )

        db.commit()

        # 6. Return generated MP3 audio to frontend
        return StreamingResponse(
            BytesIO(audio_data),
            media_type="audio/mpeg",
            headers={
                "Content-Disposition": (
                    f'inline; filename="{audio_filename}"'
                ),
                "Cache-Control": "no-store",
                "X-Audio-Filename": audio_filename
            }
        )

    except ValueError as error:

        raise HTTPException(
            status_code=422,
            detail=str(error)
        )

    except FileNotFoundError:

        raise HTTPException(
            status_code=500,
            detail="TTS configuration or required resource is missing."
        )

    except Exception as error:

        if db:
            db.rollback()

        # Remove audio if history could not be saved
        if audio_path and audio_path.exists():

            with storage_lock:
                audio_path.unlink()

        print(f"TTS generation error: {error}")

        raise HTTPException(
            status_code=500,
            detail="Speech generation or history saving failed."
        )

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()
# --------------------------------------------------
# 4. DOWNLOAD PREVIOUSLY GENERATED TTS AUDIO
# --------------------------------------------------

@router.get("/history/{history_id}/download")
async def download_history_audio(
    history_id: int,
    current_user: dict = Depends(get_current_user)
):
    db = None
    cursor = None

    try:
        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        # Verify that this TTS record belongs to the logged-in user
        cursor.execute(
            """
            SELECT audio_filename
            FROM speech_history
            WHERE id = %s
              AND user_id = %s
              AND activity_type = 'TTS'
            """,
            (history_id, current_user["id"])
        )

        record = cursor.fetchone()

        if not record or not record["audio_filename"]:
            raise HTTPException(
                status_code=404,
                detail="Audio record not found."
            )

        audio_filename = record["audio_filename"]

        # Prevent unsafe file paths
        if Path(audio_filename).name != audio_filename:
            raise HTTPException(
                status_code=400,
                detail="Invalid audio filename."
            )

        audio_path = AUDIO_DIR / audio_filename

        if not audio_path.is_file():
            raise HTTPException(
                status_code=404,
                detail="Audio file is no longer available."
            )

        return FileResponse(
            path=audio_path,
            media_type="audio/mpeg",
            filename=audio_filename
        )

    except HTTPException:
        raise

    except Exception as error:
        print(f"History audio download error: {error}")

        raise HTTPException(
            status_code=500,
            detail="Unable to download audio."
        )

    finally:
        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()