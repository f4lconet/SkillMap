"""Подключения внешних сервисов и история импорта навыков.

Подключение — это OAuth-интеграция аккаунта: пользователь разрешает доступ на
стороне GitHub/Stepik, а мы сохраняем токен в зашифрованном виде
(`app/core/crypto.py`). Читаются только публичные репозитории GitHub и курсы,
на которые записан сам пользователь на Stepik; пароли не запрашиваются.
"""
from __future__ import annotations

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, IdMixin, TimestampMixin, utcnow


class Integration(Base, IdMixin, TimestampMixin):
    """Подключённый аккаунт сервиса: github | stepik.

    `account` — логин GitHub или username Stepik, `external_id` — неизменяемый id
    на стороне сервиса. `access_token`/`refresh_token` хранятся только в
    зашифрованном виде. В `settings` лежат безопасные для показа поля профиля
    (имя, аватар) и `scope`.
    """

    __tablename__ = "integrations"
    __table_args__ = (
        UniqueConstraint("user_id", "source", name="uq_integration_user_source"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    # github | stepik
    source: Mapped[str] = mapped_column(String(20))
    account: Mapped[str] = mapped_column(String(200), default="")
    external_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    settings: Mapped[dict[str, Any]] = mapped_column(
        JSONB, default=dict, nullable=False
    )
    access_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    refresh_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    token_expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    last_synced_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class ImportRun(Base, IdMixin):
    """Сохранённый результат прогона импорта — чтобы страница не теряла состояние.

    В `suggestions` лежит сериализованный ответ preview (те же поля, что в API),
    поэтому историю можно показать без повторного обращения к GitHub/Stepik.
    """

    __tablename__ = "import_runs"

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utcnow, index=True
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True
    )
    # github | stepik
    source: Mapped[str] = mapped_column(String(20))
    account: Mapped[str] = mapped_column(String(200), default="")
    # Сколько репозиториев/курсов реально просмотрено внешним сервисом
    scanned_items: Mapped[int] = mapped_column(Integer, default=0)
    total_signals: Mapped[int] = mapped_column(Integer, default=0)
    suggestions: Mapped[list[dict[str, Any]]] = mapped_column(
        JSONB, default=list, nullable=False
    )
    unmatched: Mapped[list[str]] = mapped_column(JSONB, default=list, nullable=False)
    already_mastered: Mapped[list[str]] = mapped_column(
        JSONB, default=list, nullable=False
    )
