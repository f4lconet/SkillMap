"""Схемы импорта навыков из GitHub и Stepik (Should, неделя 5)."""

from __future__ import annotations

import uuid
from typing import Literal

from pydantic import BaseModel, Field

ImportSource = Literal["github", "stepik"]


class ImportEvidence(BaseModel):
    """Чем именно подтверждён навык: язык, тема репозитория, название курса."""

    source: str
    title: str
    url: str = ""
    confidence: float
    context: str = Field(
        default="", description="Репозиторий GitHub или курс Stepik, где найден сигнал"
    )


class ImportSuggestion(BaseModel):
    skill_id: uuid.UUID
    slug: str
    title: str
    confidence: float
    evidence: list[ImportEvidence] = Field(default_factory=list)


class ImportPreview(BaseModel):
    """Результат «сухого» прогона импорта — ничего не записывается в БД."""

    source: ImportSource
    account: str
    total_signals: int
    suggestions: list[ImportSuggestion] = Field(default_factory=list)
    unmatched: list[str] = Field(default_factory=list)
    already_mastered: list[str] = Field(default_factory=list)


class ImportApplyRequest(BaseModel):
    skill_ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    source: ImportSource = "github"
    self_score: int | None = Field(default=None, ge=1, le=5)


class ImportedSkill(BaseModel):
    skill_id: uuid.UUID
    slug: str


class ImportApplyResponse(BaseModel):
    source: ImportSource
    applied: list[ImportedSkill] = Field(default_factory=list)
    total_mastered: int = 0
