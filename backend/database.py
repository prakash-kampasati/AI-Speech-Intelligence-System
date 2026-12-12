
import os
from pathlib import Path

import mysql.connector
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


def get_db_connection():
    """Connect to local MySQL or remote TiDB Cloud."""

    db_host = os.getenv("DB_HOST", "127.0.0.1")
    is_remote = db_host not in ("127.0.0.1", "localhost")

    connection_config = {
        "host": db_host,
        "port": int(os.getenv("DB_PORT", "3306")),
        "user": os.getenv("DB_USER"),
        "password": os.getenv("DB_PASSWORD"),
        "database": os.getenv("DB_NAME"),
    }

    if is_remote:
        ca_path = BASE_DIR / "isrgrootx1.pem"

        if not ca_path.exists():
            raise FileNotFoundError(
                f"TiDB CA certificate not found: {ca_path}"
            )

        connection_config.update({
            "ssl_ca": str(ca_path),
            "ssl_verify_cert": True,
            "ssl_verify_identity": True,
        })

    return mysql.connector.connect(**connection_config)
