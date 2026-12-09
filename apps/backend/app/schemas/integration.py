"""Схемы страницы «Интеграции»: состояние подключений и история импорта.

Подключение — это OAuth-интеграция аккаунта GitHub/Stepik. Наружу отдаётся
только публичная часть: логин/имя, аватар, согласованные scope и время
синхронизации. Токены доступа в ответы API не попадают никогда.
"""

from __future__ import annotations

import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.importer import ImportSource, ImportSuggestion


class ImportRunRead(BaseModel):
    """Сохранённый прогон импорта — то, что страница показывает после перезагрузки."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    source: ImportSource
    account: str = ""
    created_at: datetime
    scanned_items: int = 0
    total_signals: int = 0
    suggestions: list[ImportSuggestion] = Field(default_factory=list)
    unmatched: list[str] = Field(default_factory=list)
    already_mastered: list[str] = Field(default_factory=list)


class IntegrationState(BaseModel):
    """Подключение сервиса; `connected=False` — карточка «Не подключён»."""

    source: ImportSource
    # Настроены ли OAuth-ключи приложения: иначе кнопка подключения недоступна
    configured: bool = False
    connected: bool = False
    account: str | None = Field(default=None, description="Логин или имя в сервисе")
    display_name: str | None = None
    avatar_url: str | None = None
    scope: str | None = Field(default=None, description="Выданные права доступа")
    connected_at: datetime | None = None
    last_synced_at: datetime | None = None
    last_run: ImportRunRead | None = None


class IntegrationsResponse(BaseModel):
    """Все сервисы страницы, включая неподключённые (порядок стабильный)."""

    connections: list[IntegrationState] = Field(default_factory=list)


class IntegrationConnectResponse(BaseModel):
    """Ссылка на страницу согласия сервиса: открывается редиректом браузера."""

    source: ImportSource
    authorize_url: str


class IntegrationSyncResponse(BaseModel):
    connection: IntegrationState
    run: ImportRunRead
