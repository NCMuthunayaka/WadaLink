import os
from pathlib import Path
from dotenv import load_dotenv

# Locate backend/.env regardless of the terminal's working directory
ENV_FILE = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_FILE)


class Settings:
    """Single application configuration used by API, DB and migrations."""

    PROJECT_NAME = "WedaLink"
    API_V1_STR = "/api/v1"
    DATABASE_URL = None
    JWT_SECRET_KEY = None
    JWT_ALGORITHM = "HS256"
    DEFAULT_CORS_ORIGINS = [
        "http://localhost:5173",
        "http://localhost:8080",
        "http://localhost:8081",
        "http://localhost",
    ]
    CORS_ORIGINS: list[str] = DEFAULT_CORS_ORIGINS

    def __init__(self) -> None:
        self.DATABASE_URL = os.getenv("DATABASE_URL")
        self.JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY") or os.getenv("SECRET_KEY")
        self.JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
        self.MEDIA_ROOT = os.getenv("MEDIA_ROOT", str(ENV_FILE.parent / "media"))
        cors_raw = os.getenv("CORS_ORIGINS", "")
        if cors_raw.strip():
            self.CORS_ORIGINS = [origin.strip() for origin in cors_raw.split(",") if origin.strip()]
        else:
            self.CORS_ORIGINS = list(self.DEFAULT_CORS_ORIGINS)
        if not self.DATABASE_URL:
            raise RuntimeError("DATABASE_URL is missing from backend/.env")
        if not self.JWT_SECRET_KEY:
            raise RuntimeError("JWT_SECRET_KEY is missing from backend/.env")


settings = Settings()
JWT_SECRET_KEY = settings.JWT_SECRET_KEY
JWT_ALGORITHM = settings.JWT_ALGORITHM
