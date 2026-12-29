"""
=========================================================

SkillBattle

Application Configuration

=========================================================
"""

from __future__ import annotations

import logging
import os
from pathlib import Path
from typing import Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings
from pydantic_settings import SettingsConfigDict

logger = logging.getLogger(__name__)


def load_environment_file_values() -> None:
    """Load local admin/runtime env values into os.environ without requiring hardcoded secrets."""
    # A staging migration is an explicitly configured one-off operation. Never
    # let a generic local/admin file silently supply production-looking values
    # when the caller has selected staging.
    if os.getenv("ENVIRONMENT", "").strip().casefold() == "staging":
        return
    if os.getenv("QUBIRA_TEST_MODE") == "1":
        test_env_file = os.getenv("QUBIRA_TEST_ENV_FILE")
        if not test_env_file:
            return
        env_paths = (Path(test_env_file),)
    else:
        env_paths = (
            Path(".env.local"),
            Path(".env"),
            Path(".env.admin"),
            Path(".env.admin.local"),
        )

    for env_path in env_paths:
        if not env_path.exists():
            continue

        for raw_line in env_path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue

            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"\'')
            if key and key not in os.environ:
                os.environ[key] = value


def normalize_async_database_url(url: str) -> str:
    """Convert libpq SSL options and postgres:// URI scheme to parameters supported by asyncpg."""
    if not url:
        return url
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql+asyncpg://", 1)
    elif url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
    if not url.startswith("postgresql"):
        return url
    parts = urlsplit(url)
    query = []
    for key, value in parse_qsl(parts.query, keep_blank_values=True):
        if key == "channel_binding":
            continue
        if key == "sslmode":
            key, value = "ssl", value or "require"
        query.append((key, value))
    return urlunsplit(parts._replace(query=urlencode(query)))


def _postgres_target(url: str) -> tuple[str | None, int | None, str]:
    parsed = urlsplit(url)
    hostname = parsed.hostname
    if hostname:
        hostname = hostname.lower().replace("-pooler.", ".")
    return hostname, parsed.port, parsed.path.lstrip("/")


def _production_async_database_url(database_url: str, configured_async_url: str) -> str:
    canonical_url = normalize_async_database_url(database_url)
    if canonical_url.startswith("postgresql://"):
        canonical_url = canonical_url.replace(
            "postgresql://",
            "postgresql+asyncpg://",
            1,
        )
    if (
        configured_async_url
        and configured_async_url != "sqlite+aiosqlite:///./skillbattle.db"
        and _postgres_target(configured_async_url) != _postgres_target(database_url)
    ):
        logger.warning(
            "Production ASYNC_DATABASE_URL targets a different database; "
            "the async engine will use DATABASE_URL."
        )
    return canonical_url



class Settings(BaseSettings):
    REDIS_URL: str = "redis://localhost:6379/0"

    # --------------------------------------------------
    # App
    # --------------------------------------------------

    APP_NAME: str = "SkillBattle"
    APP_VERSION: str = "2.0.0"
    DEBUG: bool = False
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    ENVIRONMENT: str = Field(default="development")
    EXECUTION_PROVIDER: str = ""
    EXECUTION_WORKER_URL: str = ""
    EXECUTION_WORKER_TOKEN: str = ""

    # --------------------------------------------------
    # Database
    # --------------------------------------------------

    DATABASE_TYPE: str = Field(default="sqlite")  # "sqlite" or "postgresql"
    DATABASE_URL: str = Field(default="sqlite:///./skillbattle.db", description="Primary DB URL")
    ASYNC_DATABASE_URL: str = Field(default="sqlite+aiosqlite:///./skillbattle.db", description="Async DB URL")
    MIGRATION_DATABASE_URL: str = Field(
        default="",
        description="Direct PostgreSQL URL used exclusively for schema migrations",
    )
    DATABASE_READINESS_MODE: Literal["legacy", "epoch"] = "legacy"

    # SQLite
    SQLITE_DATABASE_URL: str = "sqlite:///./skillbattle.db"
    SQLITE_ASYNC_DATABASE_URL: str = "sqlite+aiosqlite:///./skillbattle.db"
    # Postgres
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_DB: str = "skillbattle_db"
    POSTGRES_USER: str = "skillbattle"
    POSTGRES_PASSWORD: str = "skillbattle"
    # --------------------------------------------------
    # JWT
    # --------------------------------------------------

    SECRET_KEY: str = Field(default="CHANGE_ME")

    # Clerk migration. Keep these empty to leave the legacy JWT path active
    # until the backend deployment has been configured with the selected
    # Clerk instance's verification settings.
    CLERK_SECRET_KEY: str = ""
    CLERK_JWT_KEY: str = ""
    CLERK_ISSUER_URL: str = ""
    CLERK_JWKS_URL: str = ""
    CLERK_AUDIENCE: str = ""
    CLERK_ALLOWED_PARTIES: str = ""
    NEON_AUTH_BASE_URL: str = ""
    NEON_AUTH_JWKS_URL: str = ""

    # --------------------------------------------------
    # CORS
    # --------------------------------------------------

    CORS_ORIGINS: str = Field(
        default=(
            "http://localhost:3000,http://127.0.0.1:3000,"
            "http://localhost:3001,http://127.0.0.1:3001,"
            "https://localhost:3000,https://127.0.0.1:3000"
        )
    )
    ALLOWED_ORIGINS: str = Field(default="", description="Comma-separated allowed origins from environment")

    ALGORITHM: str = "HS256"

    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30

    REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    FRONTEND_URL: str = "http://localhost:3000"

    # --------------------------------------------------
    # AI Providers
    # --------------------------------------------------

    AI_PROVIDER: str = "ollama"

    OLLAMA_URL: str = "http://localhost:11434"

    OLLAMA_MODEL: str = "llama3.1:8b"

    AI_PROVIDER_CONNECT_TIMEOUT_SECONDS: float = Field(default=5, gt=0)
    AI_PROVIDER_READ_TIMEOUT_SECONDS: float = Field(default=120, gt=0)
    AI_PROVIDER_HEALTH_TIMEOUT_SECONDS: float = Field(default=3, gt=0)
    AI_PROVIDER_MAX_ATTEMPTS: int = Field(default=3, ge=1, le=5)
    AI_PROVIDER_RETRY_BASE_SECONDS: float = Field(default=0.5, ge=0, le=5)

    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.1-flash-lite"

    OPENAI_API_KEY: str = ""
    OPENAI_MODEL: str = "gpt-4o-mini"

    ANTHROPIC_API_KEY: str = ""

    DEEPSEEK_API_KEY: str = ""

    # --------------------------------------------------
    # External opportunity search
    # --------------------------------------------------

    JSEARCH_API_KEY: str = ""
    JSEARCH_COUNTRIES: str = "us,in,gb,ca,au,de"

    @field_validator("JSEARCH_COUNTRIES")
    @classmethod
    def validate_jsearch_countries(cls, value: str) -> str:
        countries = [country.strip().lower() for country in value.split(",") if country.strip()]
        if not 1 <= len(countries) <= 8 or any(
            len(country) != 2 or not country.isalpha() for country in countries
        ):
            raise ValueError("JSEARCH_COUNTRIES must contain between 1 and 8 two-letter country codes.")
        if len(set(countries)) != len(countries):
            raise ValueError("JSEARCH_COUNTRIES cannot contain duplicate country codes.")
        return ",".join(countries)

    # --------------------------------------------------
    # Production Integrations (Email, Cloud, OAuth, Monitoring)
    # --------------------------------------------------

    RESEND_API_KEY: str = ""
    EMAIL_FROM: str = "SkillBattle Verification <no-reply@skillbattle.com>"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = "SkillBattle <no-reply@skillbattle.com>"

    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""

    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""

    SENTRY_DSN: str = ""

    # --------------------------------------------------
    # Uploads
    # --------------------------------------------------

    UPLOAD_DIR: str = "uploads"

    MAX_UPLOAD_SIZE: int = 20 * 1024 * 1024

    ALLOWED_EXTENSIONS: list[str] = [
        ".pdf",
        ".docx",
    ]

    # --------------------------------------------------
    # Development helpers
    # --------------------------------------------------

    # When True, the startup DB initializer will remove the existing
    # SQLite database file before creating tables. This is useful for
    # tests or one-off resets but dangerous in active development where
    # you want data to persist across restarts. Default: False.
    RESET_DB: bool = False

    # --------------------------------------------------

    model_config = SettingsConfigDict(
        # File loading is performed explicitly by load_environment_file_values.
        # Keeping pydantic-settings from loading a second set of files ensures
        # staging cannot accidentally inherit a generic or production file.
        env_file=None,
        case_sensitive=True,
        extra="ignore",
    )

    @property
    def effective_cors_origins(self) -> list[str]:
        """Return the CORS origin list, preferring env-driven ALLOWED_ORIGINS."""
        raw = self.ALLOWED_ORIGINS or os.getenv("ALLOWED_ORIGINS") or os.getenv("CORS_ORIGINS") or ""
        if raw:
            values = [origin.strip() for origin in raw.split(",") if origin.strip()]
            if values:
                return values
        return self.CORS_ORIGINS

    @model_validator(mode="before")
    @classmethod
    def load_runtime_secrets(cls, data):
        load_environment_file_values()
        return data

    @model_validator(mode="after")
    def populate_database_urls(self):
        """Build default DB URLs from the DB type when environment values are not set.

        Supports Render, Heroku, Supabase, Neon (postgres:// and postgresql:// schemes).
        Auto-normalizes Postgres URLs and handles asyncpg driver conversion.
        """
        import sys
        import secrets

        # 1. Normalize postgres:// scheme (Render / Heroku default) to postgresql:// for SQLAlchemy
        database_url = (self.DATABASE_URL or "").strip()
        if database_url.startswith("postgres://"):
            database_url = database_url.replace("postgres://", "postgresql://", 1)
            self.DATABASE_URL = database_url

        async_database_url = (self.ASYNC_DATABASE_URL or "").strip()
        if async_database_url.startswith("postgres://"):
            async_database_url = async_database_url.replace("postgres://", "postgresql+asyncpg://", 1)
            self.ASYNC_DATABASE_URL = async_database_url

        database_type = (self.DATABASE_TYPE or "").strip().lower()
        environment = (self.ENVIRONMENT or "").strip().lower()

        is_testing = "pytest" in sys.modules or bool(os.getenv("PYTEST_CURRENT_TEST"))
        is_placeholder_pg = (
            "ep-xxx" in database_url
            or "user:password" in database_url
            or "ep-xxx" in async_database_url
            or "******" in database_url
            or "******" in async_database_url
        )

        # 2. Production Environment Verification
        if environment == "production":
            if not self.SECRET_KEY or self.SECRET_KEY in ("CHANGE_ME", "secret", "default_secret") or len(self.SECRET_KEY) < 32:
                logger.warning("⚠️ Production SECRET_KEY is missing or insecure. Auto-generating secure runtime SECRET_KEY.")
                self.SECRET_KEY = secrets.token_hex(32)
            if (
                not database_url
                or is_placeholder_pg
                or not database_url.startswith("postgresql")
            ):
                raise ValueError(
                    "Production requires a real PostgreSQL DATABASE_URL. "
                    "Configure DATABASE_URL and ASYNC_DATABASE_URL before starting the API."
                )

        # 3. Development / Testing / SQLite fallback
        if is_testing or environment == "test":
            if database_url.startswith("postgresql"):
                self.DATABASE_TYPE = "postgresql"
                if not async_database_url or async_database_url.startswith("sqlite"):
                    self.ASYNC_DATABASE_URL = normalize_async_database_url(database_url)
                else:
                    self.ASYNC_DATABASE_URL = normalize_async_database_url(async_database_url)
                return self
            if database_url.startswith("sqlite"):
                if database_url == "sqlite:///./skillbattle.db":
                    self.DATABASE_URL = self.SQLITE_DATABASE_URL
                if (
                    not async_database_url
                    or async_database_url == "sqlite+aiosqlite:///./skillbattle.db"
                ):
                    self.ASYNC_DATABASE_URL = self.SQLITE_ASYNC_DATABASE_URL
                self.DATABASE_TYPE = "sqlite"
                return self
            raise ValueError("Test execution requires an explicit SQLite or PostgreSQL DATABASE_URL.")

        if is_placeholder_pg or environment in ("development", "dev") or not os.getenv("DATABASE_URL"):
            self.DATABASE_TYPE = "sqlite"
            self.DATABASE_URL = self.SQLITE_DATABASE_URL
            self.ASYNC_DATABASE_URL = self.SQLITE_ASYNC_DATABASE_URL
            return self

        is_postgres = database_url.startswith("postgresql") or async_database_url.startswith("postgresql") or database_type == "postgresql"

        # 4. Configure PostgreSQL when valid DATABASE_URL is present
        if is_postgres:
            self.DATABASE_TYPE = "postgresql"
            if environment == "production" and database_url.startswith("postgresql"):
                self.ASYNC_DATABASE_URL = _production_async_database_url(
                    database_url,
                    self.ASYNC_DATABASE_URL,
                )
                return self
            if not async_database_url or async_database_url.startswith("sqlite"):
                self.ASYNC_DATABASE_URL = database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
            self.ASYNC_DATABASE_URL = normalize_async_database_url(self.ASYNC_DATABASE_URL)
            if self.ASYNC_DATABASE_URL.startswith("postgresql://"):
                self.ASYNC_DATABASE_URL = self.ASYNC_DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)
            return self

        self.DATABASE_TYPE = "sqlite"
        self.DATABASE_URL = self.SQLITE_DATABASE_URL
        self.ASYNC_DATABASE_URL = self.SQLITE_ASYNC_DATABASE_URL
        return self


def get_settings() -> Settings:
    load_environment_file_values()
    return Settings()


settings = get_settings()
