"""OAuth2-подключение аккаунтов GitHub и Stepik.

Единая точка для «Подключить аккаунт»: строит ссылку на страницу согласия
провайдера и обменивает код на токены. GitHub переиспользует логику входа
(`github_oauth`), Stepik реализован здесь же по документации
https://stepik.org/oauth2/applications/.

Полученные токены сохраняются только в зашифрованном виде.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import urlencode

import httpx
from fastapi import HTTPException

from app.core.config import get_settings
from app.services import github_oauth

STEPIK_AUTHORIZE_URL = "https://stepik.org/oauth2/authorize/"
STEPIK_TOKEN_URL = "https://stepik.org/oauth2/token/"
OAUTH_TIMEOUT = 15.0

# read:user — профиль, user:email — подтверждённый email аккаунта. Публичные
# репозитории читаются без write-доступа (public_repo не запрашиваем), а любой
# OAuth-токен поднимает лимит GitHub API с 60 до 5000 запросов в час.
GITHUB_INTEGRATION_SCOPE = "read:user user:email"
STEPIK_INTEGRATION_SCOPE = "read"

# Единственные поддерживаемые сервисы: неизвестный source — ошибка, а не GitHub.
SUPPORTED_SOURCES: tuple[str, ...] = ("github", "stepik")


class OAuthError(Exception):
    """Подключение не удалось. `code` уходит во фронтенд как `integration_error`."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


def _require_source(source: str) -> None:
    if source not in SUPPORTED_SOURCES:
        raise OAuthError("unsupported_source", f"Сервис «{source}» не поддерживается")


@dataclass(frozen=True)
class OAuthTokens:
    access_token: str
    refresh_token: str | None = None
    expires_at: datetime | None = None


def _expires_at(expires_in: int | float | None) -> datetime | None:
    if not expires_in:
        return None
    return datetime.now(UTC) + timedelta(seconds=int(expires_in))


def _stepik_configured() -> bool:
    s = get_settings()
    return bool(s.stepik_client_id and s.stepik_client_secret and s.stepik_redirect_uri)


def is_configured(source: str) -> bool:
    if source == "github":
        return github_oauth.github_configured()
    if source == "stepik":
        return _stepik_configured()
    return False


def build_authorize_url(source: str, state: str) -> str:
    """Ссылка на страницу согласия провайдера с нашим подписанным `state`."""
    _require_source(source)
    if source == "github":
        try:
            return github_oauth.build_github_authorize_url(
                state, scope=GITHUB_INTEGRATION_SCOPE
            )
        except HTTPException as exc:
            raise OAuthError("not_configured", str(exc.detail)) from exc
    if not _stepik_configured():
        raise OAuthError("not_configured", "Stepik OAuth не настроен")
    s = get_settings()
    params = {
        "response_type": "code",
        "client_id": s.stepik_client_id,
        "redirect_uri": s.stepik_redirect_uri,
        "scope": STEPIK_INTEGRATION_SCOPE,
        "state": state,
    }
    return f"{STEPIK_AUTHORIZE_URL}?{urlencode(params)}"


async def _stepik_token_request(data: dict[str, str]) -> OAuthTokens:
    s = get_settings()
    try:
        async with httpx.AsyncClient(timeout=OAUTH_TIMEOUT) as client:
            response = await client.post(
                STEPIK_TOKEN_URL,
                data=data,
                auth=(s.stepik_client_id or "", s.stepik_client_secret or ""),
                headers={"Accept": "application/json"},
            )
            response.raise_for_status()
            payload = response.json()
    except httpx.HTTPError as exc:
        raise OAuthError(
            "exchange_failed", "Stepik не подтвердил доступ к аккаунту"
        ) from exc
    access_token = payload.get("access_token")
    if not access_token:
        raise OAuthError("exchange_failed", "Stepik не вернул токен доступа")
    return OAuthTokens(
        access_token=access_token,
        refresh_token=payload.get("refresh_token"),
        expires_at=_expires_at(payload.get("expires_in")),
    )


async def exchange_code(source: str, code: str) -> OAuthTokens:
    """Меняет `code` из callback на токены доступа."""
    _require_source(source)
    if source == "stepik":
        s = get_settings()
        return await _stepik_token_request(
            {
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": s.stepik_redirect_uri or "",
            }
        )
    try:
        access_token = await github_oauth.exchange_code_for_token(code)
    except HTTPException as exc:
        raise OAuthError(
            "exchange_failed", str(exc.detail) or "GitHub не подтвердил доступ"
        ) from exc
    except httpx.HTTPError as exc:
        raise OAuthError(
            "exchange_failed", "GitHub не подтвердил доступ к аккаунту"
        ) from exc
    if not access_token:
        raise OAuthError("exchange_failed", "GitHub не вернул токен доступа")
    return OAuthTokens(access_token=access_token)


async def refresh_access_token(source: str, refresh_token: str) -> OAuthTokens:
    """Обновляет токен доступа. GitHub refresh-токены не выдаёт."""
    _require_source(source)
    if source == "github":
        raise OAuthError("reauth_required", "Требуется повторное подключение GitHub")
    tokens = await _stepik_token_request(
        {"grant_type": "refresh_token", "refresh_token": refresh_token}
    )
    return OAuthTokens(
        access_token=tokens.access_token,
        refresh_token=tokens.refresh_token or refresh_token,
        expires_at=tokens.expires_at,
    )
