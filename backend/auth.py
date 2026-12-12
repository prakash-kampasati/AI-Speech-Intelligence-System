
import os
from pathlib import Path
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from dotenv import load_dotenv
from pwdlib import PasswordHash

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from database import get_db_connection


# --------------------------------------------------
# 1. LOAD ENVIRONMENT CONFIGURATION
# --------------------------------------------------

BACKEND_DIR = Path(__file__).resolve().parent
load_dotenv(BACKEND_DIR / ".env")

JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")

ACCESS_TOKEN_EXPIRE_MINUTES = int(
    os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
)

if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is missing from .env")


# --------------------------------------------------
# 2. INITIALIZE SECURITY
# --------------------------------------------------

JWT_ALGORITHM = "HS256"

password_hasher = PasswordHash.recommended()

security = HTTPBearer(auto_error=False)


# --------------------------------------------------
# 3. CREATE ACCESS TOKEN
# --------------------------------------------------

def create_access_token(user_id: int, username: str):

    now = datetime.now(timezone.utc)

    payload = {
        "sub": username,
        "uid": user_id,
        "iat": now,
        "exp": now + timedelta(
            minutes=ACCESS_TOKEN_EXPIRE_MINUTES
        )
    }

    return jwt.encode(
        payload,
        JWT_SECRET_KEY,
        algorithm=JWT_ALGORITHM
    )


# --------------------------------------------------
# 4. VERIFY TOKEN AND RETRIEVE USER
# --------------------------------------------------

def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security)
):

    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required",
            headers={"WWW-Authenticate": "Bearer"}
        )

    token = credentials.credentials

    db = None
    cursor = None

    try:
        payload = jwt.decode(
            token,
            JWT_SECRET_KEY,
            algorithms=[JWT_ALGORITHM]
        )

        user_id = payload.get("uid")
        username = payload.get("sub")

        if user_id is None and not username:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid authentication token"
            )

        db = get_db_connection()
        cursor = db.cursor(dictionary=True)

        # Validate using permanent user ID.
        # Username changes will not invalidate an existing token.
        if user_id is not None:

            cursor.execute(
                """
                SELECT id, username, email, full_name
                FROM users
                WHERE id = %s
                """,
                (user_id,)
            )

        else:
            # Compatibility with older tokens without user ID
            cursor.execute(
                """
                SELECT id, username, email, full_name
                FROM users
                WHERE username = %s
                """,
                (username,)
            )

        user = cursor.fetchone()

        if not user:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account not found",
                headers={"WWW-Authenticate": "Bearer"}
            )

        return user

    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"}
        )

    finally:
        if cursor:
            cursor.close()

        if db and db.is_connected():
            db.close()
