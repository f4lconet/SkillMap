from functools import lru_cache
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    environment: str = "development"
    database_url: str
    secret_key: str = Field(min_length=16)

    access_token_minutes: int = 15
    refresh_token_days: int = 30
    reset_token_minutes: int = 60

    cors_origins: list[str] = ["http://localhost:3000"]
    frontend_url: str = "http://localhost:3000"

    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_security: Literal["auto", "none", "starttls", "ssl"] = "auto"
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    mail_from: str = "SkillMap <no-reply@skillmap.local>"

    # GitHub OAuth: вход и подключение аккаунта используют один callback URL —
    # поток интеграции распознаётся по подписанному `state`.
    github_client_id: str | None = None
    github_client_secret: str | None = None
    github_redirect_uri: str | None = None

    # Stepik OAuth2: ключи приложения — https://stepik.org/oauth2/applications/
    stepik_client_id: str | None = None
    stepik_client_secret: str | None = None
    stepik_redirect_uri: str | None = None

    # Ключ шифрования токенов внешних сервисов. Если не задан, выводится из SECRET_KEY.
    token_encryption_key: str | None = None

    @property
    def is_development(self) -> bool:
        return self.environment == "development"

    @property
    def frontend_base(self) -> str:
        """Адрес фронтенда без завершающего слэша — для сборки ссылок в редиректах."""
        return self.frontend_url.rstrip("/")


@lru_cache
def get_settings() -> Settings:
    return Settings()
