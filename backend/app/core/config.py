from typing import List, Union
from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict
import os
from pathlib import Path

# Resolve base directory (backend folder)
BASE_DIR = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    PROJECT_NAME: str = "AI Smart Farming Assistant – AgriAI"
    VERSION: str = "1.0.0"
    ENVIRONMENT: str = "development"
    API_V1_STR: str = "/api"

    # Database Settings (PostgreSQL default with pgvector, multi-dialect resilient)
    DB_ENGINE: str = "postgresql"  # "postgresql", "sqlite", "mysql"
    POSTGRES_HOST: str = "127.0.0.1"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "agriai_db"

    # MySQL / Alternative fallback settings
    MYSQL_HOST: str = "127.0.0.1"
    MYSQL_PORT: int = 3306
    MYSQL_USER: str = "root"
    MYSQL_PASSWORD: str = ""
    MYSQL_DATABASE: str = "agriai_db"

    # Generic DATABASE_URL (supports postgresql://, postgresql+asyncpg://, sqlite+aiosqlite://, mysql+asyncmy://)
    DATABASE_URL: str = ""

    # Connection Pool Settings
    DB_POOL_SIZE: int = 10
    DB_MAX_OVERFLOW: int = 20
    DB_POOL_RECYCLE: int = 3600
    DB_POOL_PRE_PING: bool = True

    # Security & JWT
    JWT_SECRET_KEY: str = Field(
        default="smart-farming-assistant-super-secret-jwt-key-2026-minimum-32-chars",
        description="Secret key for signing JWT tokens",
    )
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 24 hours

    # AI & Vector DB
    GEMINI_API_KEY: str = ""
    LLM_MODEL: str = "gemini-2.0-flash"
    EMBEDDING_MODEL: str = "sentence-transformers/all-MiniLM-L6-v2"
    VECTOR_DB_TYPE: str = "pgvector"  # "pgvector", "qdrant", "memory"
    QDRANT_URL: str = "http://127.0.0.1:6333"
    QDRANT_API_KEY: str = ""
    QDRANT_COLLECTION: str = "smart_farming_docs"

    # Advanced RAG Configurations
    RAG_CHUNK_SIZE: int = 500
    RAG_CHUNK_OVERLAP: int = 100
    RAG_TOP_K: int = 4
    RAG_SIMILARITY_THRESHOLD: float = 0.20
    RAG_MIN_ANSWER_SCORE: float = Field(default=0.60, ge=0.0, le=1.0)
    RAG_HYBRID_SEARCH: bool = True
    RAG_DEDUPLICATION_ENABLED: bool = True
    LLM_REQUEST_TIMEOUT_SECONDS: int = 15

    # Security & Guardrails
    RATE_LIMIT_PER_MINUTE: int = 60
    MAX_UPLOAD_SIZE_MB: int = 25
    SUPPORTED_LANGUAGES: List[str] = ["English", "Telugu", "Hindi"]

    # CORS & Networking
    CORS_ORIGINS: Union[str, List[str]] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    # Logging & File Storage
    LOG_LEVEL: str = "INFO"
    UPLOAD_DIR: str = str(BASE_DIR / "uploads")

    model_config = SettingsConfigDict(
        env_file=str(BASE_DIR / ".env"),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        return ["http://localhost:5173", "http://127.0.0.1:5173"]

    @property
    def async_database_url(self) -> str:
        """Returns asynchronous SQLAlchemy database URL with automatic driver mapping."""
        url = self.DATABASE_URL.strip() if self.DATABASE_URL else ""
        if url:
            if url.startswith("postgres://"):
                return url.replace("postgres://", "postgresql+asyncpg://", 1)
            elif url.startswith("postgresql://"):
                return url.replace("postgresql://", "postgresql+asyncpg://", 1)
            elif url.startswith("postgresql+asyncpg://"):
                return url
            elif url.startswith("sqlite://"):
                return url.replace("sqlite://", "sqlite+aiosqlite://", 1)
            elif url.startswith("sqlite+aiosqlite://"):
                return url
            elif url.startswith("mysql://"):
                return url.replace("mysql://", "mysql+asyncmy://", 1)
            elif url.startswith("mysql+asyncmy://"):
                return url
            return url

        # Construct from PostgreSQL credentials
        if self.DB_ENGINE == "postgresql":
            auth_part = self.POSTGRES_USER
            if self.POSTGRES_PASSWORD:
                auth_part += f":{self.POSTGRES_PASSWORD}"
            return (
                f"postgresql+asyncpg://{auth_part}@{self.POSTGRES_HOST}:{self.POSTGRES_PORT}/"
                f"{self.POSTGRES_DB}"
            )

        if self.DB_ENGINE == "mysql":
            auth_part = self.MYSQL_USER
            if self.MYSQL_PASSWORD:
                auth_part += f":{self.MYSQL_PASSWORD}"
            return (
                f"mysql+asyncmy://{auth_part}@{self.MYSQL_HOST}:{self.MYSQL_PORT}/"
                f"{self.MYSQL_DATABASE}?charset=utf8mb4"
            )

        # Default SQLite fallback
        sqlite_file = BASE_DIR / "agriai.db"
        return f"sqlite+aiosqlite:///{sqlite_file.as_posix()}"


settings = Settings()

# Ensure uploads directory exists
os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
