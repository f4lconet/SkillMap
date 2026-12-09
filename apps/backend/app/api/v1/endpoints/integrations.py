"""OAuth-подключение аккаунтов GitHub и Stepik (страница «Интеграции»).

Поток подключения:

1. Фронтенд с access-токеном вызывает `GET /me/integrations/{source}/connect`
   и получает ссылку на страницу согласия провайдера.
2. Провайдер возвращает браузер на `GET /me/integrations/{source}/callback`
   с `code` и подписанным `state` — по нему мы понимаем, кто подключается.
3. Сервис меняет код на токен, сохраняет его зашифрованным, делает первый
   импорт и редиректит пользователя обратно на страницу «Интеграции».

Пароли не запрашиваются: пользователь подтверждает доступ на стороне сервиса
и может отозвать его в настройках GitHub/Stepik.
"""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Query, status
from fastapi.responses import RedirectResponse

from app.api.deps import CurrentUser, DbSession
from app.schemas.importer import ImportSource
from app.schemas.integration import (
    ImportRunRead,
    IntegrationConnectResponse,
    IntegrationsResponse,
    IntegrationSyncResponse,
)
from app.services import integrations as integrations_service

router = APIRouter(prefix="/me/integrations", tags=["integrations"])


def _frontend_redirect(query: str) -> RedirectResponse:
    return RedirectResponse(
        integrations_service.integrations_page_url(query), status_code=302
    )


@router.get(
    "",
    response_model=IntegrationsResponse,
    summary="Состояние подключений GitHub и Stepik",
)
async def read_integrations(db: DbSession, user: CurrentUser) -> IntegrationsResponse:
    return await integrations_service.list_states(db, user)


@router.get(
    "/{source}/connect",
    response_model=IntegrationConnectResponse,
    summary="Начать подключение аккаунта: ссылка на страницу согласия сервиса",
)
async def connect_integration(
    source: ImportSource,
    user: CurrentUser,
) -> IntegrationConnectResponse:
    return IntegrationConnectResponse(
        source=source, authorize_url=integrations_service.start_connect(user, source)
    )


@router.get(
    "/{source}/callback",
    summary="Callback OAuth: обмен кода на токен, импорт и возврат на страницу интеграций",
    include_in_schema=True,
)
async def oauth_callback(
    source: ImportSource,
    db: DbSession,
    state: Annotated[
        str | None, Query(description="Подписанное состояние подключения")
    ] = None,
    code: Annotated[str | None, Query()] = None,
    error: Annotated[str | None, Query()] = None,
) -> RedirectResponse:
    query = await integrations_service.finish_connect(
        db, source=source, state=state, code=code, error=error
    )
    return _frontend_redirect(query)


@router.post(
    "/{source}/sync",
    response_model=IntegrationSyncResponse,
    summary="Повторно прочитать данные подключённого аккаунта",
)
async def sync_integration(
    source: ImportSource,
    db: DbSession,
    user: CurrentUser,
    profession_id: Annotated[
        uuid.UUID | None, Query(description="Ограничить профессией")
    ] = None,
) -> IntegrationSyncResponse:
    return await integrations_service.sync(db, user, source, profession_id)


@router.delete(
    "/{source}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Отключить аккаунт (токен удаляется, подтверждённые навыки остаются)",
)
async def disconnect_integration(
    source: ImportSource,
    db: DbSession,
    user: CurrentUser,
) -> None:
    await integrations_service.disconnect(db, user, source)


@router.get(
    "/{source}/last-import",
    response_model=ImportRunRead | None,
    summary="Последний сохранённый прогон импорта по сервису (null — импорта ещё не было)",
)
async def last_import(
    source: ImportSource,
    db: DbSession,
    user: CurrentUser,
) -> ImportRunRead | None:
    return await integrations_service.run_read(db, user, source)
