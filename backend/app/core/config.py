from functools import lru_cache
from pydantic_settings import BaseSettings
from pydantic import AnyUrl, field_validator, Field, AliasChoices
from typing import Optional
import secrets


class Settings(BaseSettings):
    """Application settings loaded from environment variables.

    Design choice: using `pydantic-settings` keeps configuration centralized and
    makes it easy to switch environments (dev/stage/prod) without code changes.
    """

    PROJECT_NAME: str = "MedIntel – Clinical Decision Support"
    API_V1_PREFIX: str = "/api/v1"

    # Include 127.0.0.1 so browsers don't block axios as "Network Error" when the app is opened
    # from that host instead of localhost (CORS is origin-sensitive).
    BACKEND_CORS_ORIGINS: list[str] = Field(
        default=["http://localhost:3000", "http://127.0.0.1:3000"],
    )

    # Security
    SECRET_KEY: str = Field(
        default_factory=lambda: secrets.token_urlsafe(32),
        validation_alias=AliasChoices("SECRET_KEY", "JWT_SECRET"),
    )
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 8
    JWT_ALGORITHM: str = "HS256"

    OPENAI_API_KEY: str | None = None

    # Database
    DATABASE_URL: str | None = Field(default=None, validation_alias=AliasChoices("DATABASE_URL", "SQLALCHEMY_DATABASE_URI"))
    POSTGRES_HOST: str = "localhost"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres"
    POSTGRES_DB: str = "medintel"

    @property
    def sqlalchemy_database_uri(self) -> str:
        """Construct a SQLAlchemy-compatible PostgreSQL URI."""
        if self.DATABASE_URL:
            if self.DATABASE_URL.startswith("postgresql://"):
                return self.DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://", 1)
            return self.DATABASE_URL
        return (
            f"postgresql+asyncpg://{self.POSTGRES_USER}:"
            f"{self.POSTGRES_PASSWORD}@{self.POSTGRES_HOST}:"
            f"{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        )

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache
def get_settings() -> Settings:
    """Cached settings instance for dependency injection."""
    return Settings()

