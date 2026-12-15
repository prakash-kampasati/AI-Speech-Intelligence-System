
import os
import tempfile
import re
from pathlib import Path

from fastapi import (
    FastAPI,
    HTTPException,
    Depends,
    UploadFile,
    File,
    Form
)

from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from database import get_db_connection
from dotenv import load_dotenv
from pathlib import Path

load_dotenv(Path(__file__).resolve().parent / ".env")
from auth import (
    create_access_token,
    get_current_user,
    password_hasher
)

from stt import transcribe_audio
from gemini_stt import transcribe_audio_gemini

from translation import translate_text
from tts_routes import router as tts_router


# --------------------------------------------------
# 1. CREATE FASTAPI APPLICATION
# --------------------------------------------------

app = FastAPI(
    title="AI Speech Intelligence System",
    description="Multilingual Speech-to-Text and Text-to-Speech Application",
    version="1.0.0"
)


# --------------------------------------------------
# 2. CONFIGURE CORS
# --------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "https://ai-speech-intelligence-system-eta.vercel.app",
        "https://ai-speech-intelligence-system-git-main-prakash-kampasati.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# --------------------------------------------------
# 3. REQUEST MODELS
# --------------------------------------------------

class LoginRequest(BaseModel):
    username: str
    password: str


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=150)
    username: str = Field(min_length=3, max_length=100)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)


class ProfileUpdateRequest(BaseModel):
    username: str | None = Field(default=None, min_length=1, max_length=100)
    email: str | None = Field(default=None, max_length=255)
    full_name: str | None = Field(default=None, max_length=150)


class SettingsUpdateRequest(BaseModel):
    default_translation_language: str | None = Field(
        default=None,
        min_length=2,
        max_length=10
    )

    preferred_tts_language: str | None = Field(
        default=None,
        min_length=2,
        max_length=10
    )

    theme: str | None = None


# --------------------------------------------------
# 4. HEALTH CHECK
# --------------------------------------------------

@app.get("/api/health")
def health_check():

    return {
        "application": "AI Speech Intelligence System",
        "status": "running",
        "message": "Backend connection successful"
    }


# --------------------------------------------------
# 5. USER REGISTRATION API
# --------------------------------------------------

@app.post("/api/auth/register")
def register(data: RegisterRequest):

    db = None
    cursor = None

    try:

        full_name = data.full_name.strip()
        username = data.username.strip()
        email = data.email.strip().lower()

        if not full_name:
            raise HTTPException(
                status_code=400,
                detail="Full name cannot be empty."
            )

        if not username:
            raise HTTPException(
                status_code=400,
                detail="Username cannot be empty."
            )

        if not re.fullmatch(r"[A-Za-z0-9_.-]+", username):
            raise HTTPException(
                status_code=400,
                detail="Username can contain letters, numbers, underscores, dots and hyphens only."
            )

        if not re.fullmatch(
            r"[^@\s]+@[^@\s]+\.[^@\s]+",
            email
        ):
            raise HTTPException(
                status_code=400,
                detail="Enter a valid email address."
            )

        if data.password != data.confirm_password:
            raise HTTPException(
                status_code=400,
                detail="Passwords do not match."
            )

        hashed_password = password_hasher.hash(data.password)

        db = get_db_connection()
        cursor = db.cursor()

        cursor.execute(
            """
            INSERT INTO users (
                username,
                email,
                full_name,
                password_hash
            )
            VALUES (%s, %s, %s, %s)
            """,
            (
                username,
                email,
                full_name,
                hashed_password
            )
        )

        new_user_id = cursor.lastrowid

        cursor.execute(
            """
            INSERT INTO user_settings (user_id)
            VALUES (%s)
            """,
            (new_user_id,)
        )

        db.commit()

        return {
            "message": "Registration successful. Please sign in.",
            "user": {
                "id": new_user_id,
                "username": username,
                "email": email,
                "full_name": full_name
            }
        }

    except HTTPException:

        if db:
            db.rollback()

        raise

    except Exception as error:

        if db:
            db.rollback()

        if getattr(error, "errno", None) == 1062:
            raise HTTPException(
                status_code=409,
                detail="Username or email is already registered."
            )

        print(f"Registration error: {error}", flush=True)

        raise HTTPException(
            status_code=500,
            detail="Unable to create your account. Please try again."
        )

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()


# --------------------------------------------------
# 6. LOGIN API
# --------------------------------------------------

@app.post("/api/auth/login")
def login(data: LoginRequest):

    db = None
    cursor = None

    try:

        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, username, password_hash
            FROM users
            WHERE username = %s
            """,
            (data.username.strip(),)
        )

        user = cursor.fetchone()

        if not user:
            raise HTTPException(
                status_code=401,
                detail="Invalid username or password"
            )

        password_valid = password_hasher.verify(
            data.password,
            user["password_hash"]
        )

        if not password_valid:
            raise HTTPException(
                status_code=401,
                detail="Invalid username or password"
            )

        access_token = create_access_token(
            user_id=user["id"],
            username=user["username"]
        )

        return {
            "message": "Login successful",
            "access_token": access_token,
            "token_type": "bearer"
        }

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()


# --------------------------------------------------
# 7. AUTHENTICATED USER API
# --------------------------------------------------

@app.get("/api/auth/me")
def get_user(current_user: dict = Depends(get_current_user)):

    return {
        "authenticated": True,
        "id": current_user["id"],
        "username": current_user["username"],
        "email": current_user["email"],
        "full_name": current_user["full_name"],
        "message": "User authenticated successfully"
    }


# --------------------------------------------------
# 8. MY ACCOUNT API
# --------------------------------------------------

@app.get("/api/account")
def get_account(current_user: dict = Depends(get_current_user)):

    db = None
    cursor = None

    try:

        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT
                id,
                username,
                email,
                full_name,
                created_at,
                updated_at
            FROM users
            WHERE id = %s
            """,
            (current_user["id"],)
        )

        account = cursor.fetchone()

        if not account:
            raise HTTPException(
                status_code=404,
                detail="Account not found"
            )

        for field in ["created_at", "updated_at"]:

            if account[field]:
                account[field] = account[field].isoformat(sep=" ")

        return {
            "message": "Account retrieved successfully",
            "account": account
        }

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()


# --------------------------------------------------
# 9. MY PROFILE API
# --------------------------------------------------

@app.get("/api/profile")
def get_profile(current_user: dict = Depends(get_current_user)):

    db = None
    cursor = None

    try:

        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT id, username, email, full_name
            FROM users
            WHERE id = %s
            """,
            (current_user["id"],)
        )

        profile = cursor.fetchone()

        if not profile:
            raise HTTPException(
                status_code=404,
                detail="Profile not found"
            )

        return {
            "message": "Profile retrieved successfully",
            "profile": profile
        }

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()


@app.put("/api/profile")
def update_profile(
    data: ProfileUpdateRequest,
    current_user: dict = Depends(get_current_user)
):

    db = None
    cursor = None

    try:

        updates = data.model_dump(exclude_unset=True)

        if not updates:
            raise HTTPException(
                status_code=400,
                detail="Provide at least one profile field to update."
            )

        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        cursor.execute(
            """
            SELECT username, email, full_name
            FROM users
            WHERE id = %s
            """,
            (current_user["id"],)
        )

        existing = cursor.fetchone()

        if not existing:
            raise HTTPException(
                status_code=404,
                detail="Profile not found"
            )

        username = existing["username"]
        email = existing["email"]
        full_name = existing["full_name"]

        if "username" in updates:

            username = (updates["username"] or "").strip()

            if not username:
                raise HTTPException(
                    status_code=400,
                    detail="Username cannot be empty."
                )

        if "email" in updates:

            email = (updates["email"] or "").strip() or None

            if email and (
                "@" not in email
                or "." not in email.split("@")[-1]
            ):
                raise HTTPException(
                    status_code=400,
                    detail="Enter a valid email address."
                )

            if email:
                email = email.lower()

        if "full_name" in updates:

            full_name = (
                (updates["full_name"] or "").strip() or None
            )

        cursor.execute(
            """
            UPDATE users
            SET username = %s,
                email = %s,
                full_name = %s
            WHERE id = %s
            """,
            (
                username,
                email,
                full_name,
                current_user["id"]
            )
        )

        db.commit()

        return {
            "message": "Profile updated successfully",
            "profile": {
                "id": current_user["id"],
                "username": username,
                "email": email,
                "full_name": full_name
            }
        }

    except HTTPException:

        if db:
            db.rollback()

        raise

    except Exception as error:

        if db:
            db.rollback()

        if getattr(error, "errno", None) == 1062:
            raise HTTPException(
                status_code=409,
                detail="Username or email is already registered."
            )

        print(f"Profile update error: {error}", flush=True)

        raise HTTPException(
            status_code=500,
            detail="Unable to update profile."
        )

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()


# --------------------------------------------------
# 10. SETTINGS HELPER
# --------------------------------------------------

def ensure_user_settings(cursor, user_id):

    cursor.execute(
        """
        INSERT IGNORE INTO user_settings (user_id)
        VALUES (%s)
        """,
        (user_id,)
    )


# --------------------------------------------------
# 11. GET SETTINGS API
# --------------------------------------------------

@app.get("/api/settings")
def get_settings(current_user: dict = Depends(get_current_user)):

    db = None
    cursor = None

    try:

        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        ensure_user_settings(
            cursor,
            current_user["id"]
        )

        db.commit()

        cursor.execute(
            """
            SELECT
                default_translation_language,
                preferred_tts_language,
                theme,
                updated_at
            FROM user_settings
            WHERE user_id = %s
            """,
            (current_user["id"],)
        )

        settings = cursor.fetchone()

        if settings and settings["updated_at"]:

            settings["updated_at"] = (
                settings["updated_at"].isoformat(sep=" ")
            )

        return {
            "message": "Settings retrieved successfully",
            "settings": settings
        }

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()


# --------------------------------------------------
# 12. UPDATE SETTINGS API
# --------------------------------------------------

@app.put("/api/settings")
def update_settings(
    data: SettingsUpdateRequest,
    current_user: dict = Depends(get_current_user)
):

    db = None
    cursor = None

    try:

        updates = data.model_dump(exclude_unset=True)

        if not updates:
            raise HTTPException(
                status_code=400,
                detail="Provide at least one setting to update."
            )

        if "theme" in updates:

            if updates["theme"] not in [
                "light",
                "dark",
                "system"
            ]:
                raise HTTPException(
                    status_code=400,
                    detail="Theme must be light, dark or system."
                )

        for field in [
            "default_translation_language",
            "preferred_tts_language"
        ]:

            if field in updates:

                value = updates[field]

                if not value or not value.strip():
                    raise HTTPException(
                        status_code=400,
                        detail=f"{field} cannot be empty."
                    )

        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        ensure_user_settings(
            cursor,
            current_user["id"]
        )

        db.commit()

        cursor.execute(
            """
            SELECT
                default_translation_language,
                preferred_tts_language,
                theme
            FROM user_settings
            WHERE user_id = %s
            """,
            (current_user["id"],)
        )

        existing = cursor.fetchone()

        translation_language = (
            existing["default_translation_language"]
        )

        tts_language = existing["preferred_tts_language"]
        theme = existing["theme"]

        if "default_translation_language" in updates:

            translation_language = updates[
                "default_translation_language"
            ].strip()

        if "preferred_tts_language" in updates:

            tts_language = updates[
                "preferred_tts_language"
            ].strip()

        if "theme" in updates:
            theme = updates["theme"]

        cursor.execute(
            """
            UPDATE user_settings
            SET default_translation_language = %s,
                preferred_tts_language = %s,
                theme = %s
            WHERE user_id = %s
            """,
            (
                translation_language,
                tts_language,
                theme,
                current_user["id"]
            )
        )

        db.commit()

        return {
            "message": "Settings updated successfully",
            "settings": {
                "default_translation_language": translation_language,
                "preferred_tts_language": tts_language,
                "theme": theme
            }
        }

    except HTTPException:

        if db:
            db.rollback()

        raise

    except Exception as error:

        if db:
            db.rollback()

        print(f"Settings update error: {error}", flush=True)

        raise HTTPException(
            status_code=500,
            detail="Unable to update settings."
        )

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()


# --------------------------------------------------
# 13. SPEECH-TO-TEXT API
# --------------------------------------------------

MAX_AUDIO_SIZE = 25 * 1024 * 1024

SUPPORTED_AUDIO_FORMATS = {
    ".mp3",
    ".wav",
    ".m4a",
    ".aac",
    ".ogg"
}


@app.post("/api/stt/transcribe")
def upload_and_transcribe(
    audio_file: UploadFile = File(...),
    source_language: str = Form("auto"),
    target_language: str = Form("en"),
    current_user: dict = Depends(get_current_user)
):

    extension = Path(
        audio_file.filename or ""
    ).suffix.lower()

    if extension not in SUPPORTED_AUDIO_FORMATS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported audio format. Use MP3, WAV, M4A, AAC or OGG."
        )

    audio_content = audio_file.file.read(
        MAX_AUDIO_SIZE + 1
    )

    if not audio_content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded audio file is empty."
        )

    if len(audio_content) > MAX_AUDIO_SIZE:
        raise HTTPException(
            status_code=413,
            detail="Audio file exceeds the 25 MB upload limit."
        )

    temporary_path = None

    try:

        with tempfile.NamedTemporaryFile(
            suffix=extension,
            delete=False
        ) as temporary_file:

            temporary_file.write(audio_content)
            temporary_path = Path(temporary_file.name)

        # --------------------------------------------------
        # SELECT STT PROVIDER
        # --------------------------------------------------

        stt_provider = os.getenv(
            "STT_PROVIDER",
            "local"
        ).lower().strip()

        if stt_provider == "gemini":

            result = transcribe_audio_gemini(
                temporary_path,
                source_language=source_language
            )

        elif stt_provider == "local":

            result = transcribe_audio(
                temporary_path,
                source_language=source_language
            )

        else:

            raise RuntimeError(
                "Invalid STT_PROVIDER. Use local or gemini."
            )

        original_text = (
            result.get("transcription") or ""
        ).strip()

        detected_language = result.get(
            "detected_language",
            "auto"
        )

        # --------------------------------------------------
        # TRANSLATION
        # --------------------------------------------------

        translation_result = {
            "translated_text": "",
            "source_language": detected_language,
            "target_language": target_language,
            "translation_route": [],
            "translation_required": False,
            "translation_error": None
        }

        if original_text:

            try:

                translation_result = translate_text(
                    text=original_text,
                    source_language=detected_language,
                    target_language=target_language
                )

            except (ValueError, HTTPException) as error:

                error_message = str(
                    getattr(error, "detail", error)
                )

                print(
                    f"TRANSLATION ERROR | "
                    f"Provider: Gemini | "
                    f"Source: {detected_language} | "
                    f"Target: {target_language} | "
                    f"Error: {error_message}",
                    flush=True
                )

                translation_result = {
                    "translated_text": "",
                    "source_language": detected_language,
                    "target_language": target_language,
                    "translation_route": [],
                    "translation_required": True,
                    "translation_error": error_message
                }


        # --------------------------------------------------
        # SAVE SPEECH HISTORY
        # --------------------------------------------------

        db = None
        cursor = None

        try:

            db = get_db_connection()
            cursor = db.cursor()

            audio_filename = Path(
                audio_file.filename or "audio"
            ).name

            # Save Speech-to-Text activity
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
                    "STT",
                    original_text,
                    translation_result["translated_text"],
                    detected_language,
                    target_language,
                    audio_filename
                )
            )

            # Save a separate Translation activity
            translated_text = (
                translation_result.get("translated_text") or ""
            ).strip()

            if translated_text:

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
                        "TRANSLATION",
                        original_text,
                        translated_text,
                        detected_language,
                        target_language,
                        audio_filename
                    )
                )

            db.commit()

        except Exception as error:

            if db:
                db.rollback()

            print(
                f"STT history saving error: {error}",
                flush=True
            )

        finally:

            if cursor:
                cursor.close()

            if db and db.is_connected():
                db.close()


        # --------------------------------------------------
        # RESPONSE
        # --------------------------------------------------

        return {
            "message": "Speech transcription completed successfully",

            "filename": Path(
                audio_file.filename or "audio"
            ).name,

            "detected_language": detected_language,

            "language_probability": result.get(
                "language_probability"
            ),

            "transcription": original_text,

            "translated_text": translation_result.get(
                "translated_text", ""
            ),

            "target_language": translation_result.get(
                "target_language", target_language
            ),

            "translation_route": translation_result.get(
                "translation_route", []
            ),

            "translation_required": translation_result.get(
                "translation_required", False
            ),

            "translation_error": translation_result.get(
                "translation_error"
            ),

            "stt_model": result.get("stt_model"),

            "language_detection_model": result.get(
                "language_detection_model"
            ),

            "segments": result.get("segments", [])
        }

    except HTTPException:
        raise

    except (ValueError, FileNotFoundError) as error:

        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception as error:

        print(
            f"Speech transcription error: {error}",
            flush=True
        )

        raise HTTPException(
            status_code=500,
            detail="Audio transcription failed. Check the backend logs."
        )

    finally:

        if temporary_path and temporary_path.exists():
            temporary_path.unlink()

        audio_file.file.close()


# --------------------------------------------------
# 14. USER SPEECH HISTORY API
# --------------------------------------------------

@app.get("/api/history")
def get_speech_history(
    activity_type: str = "ALL",
    search: str = "",
    current_user: dict = Depends(get_current_user)
):

    db = None
    cursor = None

    try:

        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        activity_type = activity_type.upper()

        if activity_type not in [
            "ALL",
            "STT",
            "TTS",
            "TRANSLATION"
        ]:
            raise HTTPException(
                status_code=400,
                detail="Invalid activity type. Use ALL, STT, TTS or TRANSLATION."
            )

        query = """
            SELECT
                id,
                activity_type,
                input_text,
                output_text,
                source_language,
                target_language,
                audio_filename,
                created_at
            FROM speech_history
            WHERE user_id = %s
        """

        params = [current_user["id"]]

        if activity_type != "ALL":

            query += " AND activity_type = %s"
            params.append(activity_type)

        if search.strip():

            query += """
                AND (
                    input_text LIKE %s
                    OR output_text LIKE %s
                    OR audio_filename LIKE %s
                )
            """

            search_value = f"%{search.strip()}%"

            params.extend([
                search_value,
                search_value,
                search_value
            ])

        query += " ORDER BY created_at DESC, id DESC"

        cursor.execute(
            query,
            tuple(params)
        )

        records = cursor.fetchall()

        for record in records:

            if record["created_at"]:

                record["created_at"] = (
                    record["created_at"].isoformat(sep=" ")
                )

        return {
            "message": "History retrieved successfully",
            "total_records": len(records),
            "history": records
        }

    except HTTPException:
        raise

    except Exception as error:

        print(f"History retrieval error: {error}", flush=True)

        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve speech history."
        )

    finally:

        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()


# --------------------------------------------------
# 15. TEXT-TO-SPEECH ROUTER
# --------------------------------------------------

app.include_router(
    tts_router,
    dependencies=[Depends(get_current_user)]
)
