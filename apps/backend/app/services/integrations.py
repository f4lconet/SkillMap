"""Подключения GitHub/Stepik и история импорта — сервис страницы «Интеграции».

Подключение — это OAuth-интеграция аккаунта: пользователь нажимает «Подключить
аккаунт», подтверждает доступ на стороне GitHub/Stepik, а сервис сохраняет
токен в зашифрованном виде (`app/core/crypto.py`). Токен нужен, чтобы читать
именно данные пользователя: его репозитории (`/user/repos`) и курсы, на которые
он записан (`/api/user-courses`). Отключение удаляет интеграцию и токены.

Прогон импорта ничего не меняет в прогрессе: он лишь сохраняет подсказки
(`ImportRun`), а запись навыков по-прежнему делает только `apply_import`.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import quote

from fastapi import HTTPException
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.crypto import TokenDecryptionError, decrypt_token, encrypt_token
from app.core.security import (
    TokenError,
    create_integration_state,
    decode_integration_state,
)
from app.models import ImportRun, Integration, User
from app.models.base import utcnow
from app.schemas.importer import ImportSource
from app.schemas.integration import (
    ImportRunRead,
    IntegrationsResponse,
    IntegrationState,
    IntegrationSyncResponse,
)
from app.services import account_oauth
from app.services import importers as importers_service
from app.services.importers import FetchedSignals

# Порядок карточек на странице «Интеграции»
SOURCES: tuple[ImportSource, ...] = ("github", "stepik")

# Сколько прогонов храним на источник — история нужна для «импорт завершён»
MAX_RUNS_PER_SOURCE = 10

# Обновляем токен заранее, чтобы запрос не упал на его истечении
TOKEN_REFRESH_SKEW = timedelta(minutes=2)

NOT_CONNECTED = "Сервис не подключён"
REAUTH_REQUIRED = "Подключение устарело — подключите аккаунт заново"
UNSUPPORTED_SOURCE = "Такой сервис не поддерживается"

# Страница, на которую возвращаем браузер после OAuth — одна на оба сервиса
INTEGRATIONS_PAGE = "/integrations"


def integrations_page_url(query: str) -> str:
    """Ссылка на страницу «Интеграции» с результатом подключения."""
    return f"{get_settings().frontend_base}{INTEGRATIONS_PAGE}?{query}"


@dataclass(frozen=True, slots=True)
class AccountProfile:
    """Единый вид подключённого аккаунта — без ветвлений у вызывающего кода."""

    account: str
    provider_id: str | None
    display_name: str | None
    avatar_url: str | None
    scope: str
    fetched: FetchedSignals


async def _account_profile(source: str, access_token: str) -> AccountProfile:
    """Читает профиль владельца токена и сигналы его данных."""
    if source == "github":
        github = await importers_service.fetch_github_account_snapshot(access_token)
        return AccountProfile(
            account=github.login,
            provider_id=github.provider_id,
            display_name=github.display_name,
            avatar_url=github.avatar_url,
            scope=account_oauth.GITHUB_INTEGRATION_SCOPE,
            fetched=github.fetched,
        )
    if source == "stepik":
        stepik = await importers_service.fetch_stepik_account_snapshot(access_token)
        return AccountProfile(
            account=stepik.username,
            provider_id=stepik.provider_id,
            display_name=stepik.display_name,
            avatar_url=None,
            scope=account_oauth.STEPIK_INTEGRATION_SCOPE,
            fetched=stepik.fetched,
        )
    raise HTTPException(400, UNSUPPORTED_SOURCE)


async def get_integration(
    db: AsyncSession, user: User, source: ImportSource
) -> Integration | None:
    return await db.scalar(
        select(Integration).where(
            Integration.user_id == user.id, Integration.source == source
        )
    )


async def _require_integration(
    db: AsyncSession, user: User, source: ImportSource
) -> Integration:
    integration = await get_integration(db, user, source)
    if integration is None:
        raise HTTPException(404, NOT_CONNECTED)
    return integration


async def latest_run(
    db: AsyncSession, user: User, source: ImportSource
) -> ImportRun | None:
    return await db.scalar(
        select(ImportRun)
        .where(ImportRun.user_id == user.id, ImportRun.source == source)
        .order_by(ImportRun.created_at.desc())
        .limit(1)
    )


def _access_token(integration: Integration) -> str:
    """Расшифровывает токен подключённого аккаунта."""
    try:
        token = decrypt_token(integration.access_token)
    except TokenDecryptionError as exc:
        raise HTTPException(409, REAUTH_REQUIRED) from exc
    if not token:
        raise HTTPException(409, REAUTH_REQUIRED)
    return token


def _needs_refresh(integration: Integration) -> bool:
    expires_at = integration.token_expires_at
    if expires_at is None or integration.refresh_token is None:
        return False
    if expires_at.tzinfo is None:  # SQLite в тестах не хранит таймзону
        expires_at = expires_at.replace(tzinfo=UTC)
    return expires_at - TOKEN_REFRESH_SKEW <= datetime.now(UTC)


async def _fresh_token(db: AsyncSession, integration: Integration) -> str:
    """Токен доступа; для Stepik при истечении обновляет его по refresh-токену."""
    if not _needs_refresh(integration):
        return _access_token(integration)
    try:
        refresh_token = decrypt_token(integration.refresh_token)
        if not refresh_token:
            raise HTTPException(409, REAUTH_REQUIRED)
        tokens = await account_oauth.refresh_access_token(
            integration.source, refresh_token
        )
    except TokenDecryptionError as exc:
        raise HTTPException(409, REAUTH_REQUIRED) from exc
    except account_oauth.OAuthError as exc:
        raise HTTPException(409, REAUTH_REQUIRED) from exc
    integration.access_token = encrypt_token(tokens.access_token)
    integration.refresh_token = encrypt_token(tokens.refresh_token)
    integration.token_expires_at = tokens.expires_at
    await db.commit()
    return tokens.access_token


def _account_settings(integration: Integration) -> dict:
    return integration.settings or {}


async def _fetch(db: AsyncSession, integration: Integration) -> FetchedSignals:
    """Сигналы подключённого аккаунта: его репозитории или его курсы."""
    token = await _fresh_token(db, integration)
    return (await _account_profile(integration.source, token)).fetched


async def _trim_runs(db: AsyncSession, user: User, source: ImportSource) -> None:
    stale = (
        await db.scalars(
            select(ImportRun.id)
            .where(ImportRun.user_id == user.id, ImportRun.source == source)
            .order_by(ImportRun.created_at.desc())
            .offset(MAX_RUNS_PER_SOURCE)
        )
    ).all()
    if stale:
        await db.execute(delete(ImportRun).where(ImportRun.id.in_(stale)))


async def _run_sync(
    db: AsyncSession,
    user: User,
    integration: Integration,
    profession_id: uuid.UUID | None = None,
    fetched: FetchedSignals | None = None,
) -> ImportRun:
    if fetched is None:
        fetched = await _fetch(db, integration)
    preview = await importers_service.preview_import(
        db,
        user,
        source=integration.source,
        account=integration.account,
        signals=fetched.signals,
        profession_id=profession_id,
    )
    run = ImportRun(
        user_id=user.id,
        source=integration.source,
        account=integration.account,
        scanned_items=fetched.scanned_items,
        total_signals=preview.total_signals,
        suggestions=[item.model_dump(mode="json") for item in preview.suggestions],
        unmatched=preview.unmatched,
        already_mastered=preview.already_mastered,
    )
    db.add(run)
    integration.last_synced_at = utcnow()
    await db.flush()
    await _trim_runs(db, user, integration.source)
    await db.commit()
    await db.refresh(integration)
    await db.refresh(run)
    return run


def _to_state(
    source: ImportSource,
    integration: Integration | None,
    run: ImportRun | None,
) -> IntegrationState:
    if integration is None:
        return IntegrationState(
            source=source, configured=account_oauth.is_configured(source)
        )
    settings = _account_settings(integration)
    display_name = settings.get("display_name")
    avatar_url = settings.get("avatar_url")
    scope = settings.get("scope")
    return IntegrationState(
        source=source,
        configured=account_oauth.is_configured(source),
        connected=True,
        account=integration.account or None,
        display_name=display_name if isinstance(display_name, str) else None,
        avatar_url=avatar_url if isinstance(avatar_url, str) else None,
        scope=scope if isinstance(scope, str) else None,
        connected_at=integration.created_at,
        last_synced_at=integration.last_synced_at,
        last_run=ImportRunRead.model_validate(run) if run is not None else None,
    )


def start_connect(user: User, source: ImportSource) -> str:
    """Ссылка на страницу согласия провайдера для подключения аккаунта."""
    try:
        state = create_integration_state(user.id, source)
        return account_oauth.build_authorize_url(source, state)
    except account_oauth.OAuthError as exc:
        raise HTTPException(
            status_code=501 if exc.code == "not_configured" else 502,
            detail=exc.message,
        ) from exc
    except TokenError as exc:
        raise HTTPException(
            500, "Не удалось подготовить ссылку подключения"
        ) from exc


async def complete_connect(
    db: AsyncSession,
    user: User,
    *,
    source: ImportSource,
    state: str,
    code: str,
    profession_id: uuid.UUID | None = None,
) -> IntegrationSyncResponse:
    """Завершает OAuth: проверяет `state`, меняет код на токен и делает импорт."""
    try:
        state_user_id, state_source = decode_integration_state(state)
    except TokenError as exc:
        raise HTTPException(
            400, "Ссылка подключения устарела — начните подключение заново"
        ) from exc
    if state_user_id != user.id or state_source != source:
        raise HTTPException(400, "Ссылка подключения не подходит этому пользователю")

    try:
        tokens = await account_oauth.exchange_code(source, code)
    except account_oauth.OAuthError as exc:
        raise HTTPException(502, exc.message) from exc

    profile = await _account_profile(source, tokens.access_token)

    integration = await get_integration(db, user, source)
    if integration is None:
        integration = Integration(user_id=user.id, source=source)
        db.add(integration)
    integration.account = profile.account
    integration.external_id = profile.provider_id
    integration.access_token = encrypt_token(tokens.access_token)
    integration.refresh_token = encrypt_token(tokens.refresh_token)
    integration.token_expires_at = tokens.expires_at
    integration.settings = {
        "display_name": profile.display_name,
        "avatar_url": profile.avatar_url,
        "scope": profile.scope,
    }
    await db.flush()

    run = await _run_sync(db, user, integration, profession_id, fetched=profile.fetched)
    return IntegrationSyncResponse(
        connection=_to_state(source, integration, run),
        run=ImportRunRead.model_validate(run),
    )


def _error_query(code: str, message: str) -> str:
    return f"integration_error={code}&integration_message={quote(message)}"


async def finish_connect(
    db: AsyncSession,
    *,
    source: ImportSource,
    state: str | None,
    code: str | None,
    error: str | None = None,
) -> str:
    """Завершает OAuth-редирект и отдаёт query-строку для страницы «Интеграции».

    Исключения наружу не выходят: любая проблема превращается в
    `integration_error`, чтобы пользователь увидел сообщение в интерфейсе,
    а не JSON-ответ в браузере.
    """
    if error or not code:
        return _error_query("denied", "Доступ не подтверждён в сервисе")
    try:
        user_id, state_source = decode_integration_state(state or "")
    except TokenError:
        return _error_query("state", "Ссылка подключения устарела, попробуйте ещё раз")
    if state_source != source:
        return _error_query("state", "Ссылка подключения относится к другому сервису")
    user = await db.scalar(select(User).where(User.id == user_id))
    if user is None:
        return _error_query("state", "Пользователь не найден, войдите заново")
    try:
        await complete_connect(db, user, source=source, state=state or "", code=code)
    except HTTPException as exc:
        return _error_query("exchange", str(exc.detail))
    return f"connected={source}"


async def sync(
    db: AsyncSession,
    user: User,
    source: ImportSource,
    profession_id: uuid.UUID | None = None,
) -> IntegrationSyncResponse:
    """Повторный прогон по сохранённым данным подключения."""
    integration = await _require_integration(db, user, source)
    run = await _run_sync(db, user, integration, profession_id)
    return IntegrationSyncResponse(
        connection=_to_state(source, integration, run),
        run=ImportRunRead.model_validate(run),
    )


async def disconnect(db: AsyncSession, user: User, source: ImportSource) -> None:
    """Отключает сервис. Уже подтверждённые навыки остаются на карте."""
    integration = await _require_integration(db, user, source)
    await db.delete(integration)
    await db.execute(
        delete(ImportRun).where(
            ImportRun.user_id == user.id, ImportRun.source == source
        )
    )
    await db.commit()


async def list_states(db: AsyncSession, user: User) -> IntegrationsResponse:
    integrations = {
        row.source: row
        for row in await db.scalars(
            select(Integration).where(Integration.user_id == user.id)
        )
    }
    runs: dict[str, ImportRun] = {}
    for source in SOURCES:
        run = await latest_run(db, user, source)
        if run is not None:
            runs[source] = run
    return IntegrationsResponse(
        connections=[
            _to_state(source, integrations.get(source), runs.get(source))
            for source in SOURCES
        ]
    )


async def run_read(
    db: AsyncSession, user: User, source: ImportSource
) -> ImportRunRead | None:
    run = await latest_run(db, user, source)
    return ImportRunRead.model_validate(run) if run is not None else None
