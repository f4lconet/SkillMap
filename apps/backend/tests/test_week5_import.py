"""Тесты импорта навыков из GitHub и Stepik (неделя 5, п.3 — приоритет Should).

Две части:
  * маппинг сигналов в навыки и разбор ответов сервисов — чистые функции без
    сети, проверяем детерминированно;
  * HTTP-эндпоинт `apply` — запись только выбранных пользователем навыков.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

import pytest
import pytest_asyncio
from httpx import AsyncClient
from sqlalchemy import select

from app.models import (
    Profession,
    ProfessionSkill,
    ProfessionStatus,
    Skill,
    User,
    UserSkill,
)
from app.services import importers as importers_service
from app.services.import_mapping import (
    COURSE_CONFIDENCE,
    LANGUAGE_CONFIDENCE,
    Signal,
    collect_matches,
)


@dataclass(frozen=True)
class FakeSkill:
    """Минимальный SkillLike: маппингу нужны только id, slug и title."""

    slug: str
    title: str

    @property
    def id(self) -> uuid.UUID:
        return uuid.uuid5(uuid.NAMESPACE_URL, self.slug)


def _skills(*pairs: tuple[str, str]) -> list[FakeSkill]:
    return [FakeSkill(slug=slug, title=title) for slug, title in pairs]


# ------------------------------- Маппинг -----------------------------------


def test_language_signal_maps_to_language_skill():
    skills = _skills(("py-basics", "Основы Python"), ("js-basics", "Основы JavaScript"))
    matches, unmatched = collect_matches(
        [Signal("github", "Python", confidence=LANGUAGE_CONFIDENCE)], skills
    )

    assert unmatched == []
    assert [match.slug for match in matches] == ["py-basics"]
    assert matches[0].confidence == LANGUAGE_CONFIDENCE
    assert len(matches[0].evidence) == 1


def test_language_without_skill_is_not_guessed():
    """«Go» есть в GitHub, но навыка под него нет — показываем как есть."""
    skills = _skills(("git-cli", "Git"), ("sql-queries", "SQL"))
    matches, unmatched = collect_matches([Signal("github", "Go")], skills)

    assert matches == []
    assert unmatched == ["Go"]


def test_ambiguous_token_is_dropped():
    """Ключ, встречающийся у 4 навыков, ничего не доказывает."""
    skills = _skills(
        ("cache-a", "Кэш A"),
        ("cache-b", "Кэш B"),
        ("cache-c", "Кэш C"),
        ("cache-d", "Кэш D"),
    )
    matches, unmatched = collect_matches([Signal("github", "Cache")], skills)

    assert matches == []
    assert unmatched == ["Cache"]


def test_curated_keywords_resolve_repeated_alias():
    """React есть у 4 навыков, но курируемое слово указывает ровно на один."""
    skills = _skills(
        ("react", "React"),
        ("react-concepts", "Концепции React"),
        ("react-native", "React Native"),
        ("react-hooks", "Хуки React"),
    )
    matches, _ = collect_matches([Signal("github", "React")], skills)

    assert [match.slug for match in matches] == ["react"]


def test_confidence_accumulates_as_noisy_or():
    """Два независимых сигнала дают больше уверенности, чем каждый по отдельности."""
    skills = _skills(("py-basics", "Основы Python"))
    matches, _ = collect_matches(
        [
            Signal("stepik", "Python", confidence=COURSE_CONFIDENCE),
            Signal("github", "Python", confidence=LANGUAGE_CONFIDENCE),
        ],
        skills,
    )

    assert len(matches) == 1
    # 1 - (1 - 0.6) * (1 - 0.85) = 0.94
    assert matches[0].confidence == 0.94
    assert len(matches[0].evidence) == 2


def test_matches_sorted_by_confidence():
    skills = _skills(("py-basics", "Основы Python"), ("git-cli", "Git"))
    matches, _ = collect_matches(
        [
            Signal("stepik", "Git", confidence=COURSE_CONFIDENCE),
            Signal("github", "Python", confidence=LANGUAGE_CONFIDENCE),
        ],
        skills,
    )

    assert [match.slug for match in matches] == ["py-basics", "git-cli"]


# ------------------------------ Эндпоинты ----------------------------------


@pytest_asyncio.fixture
async def python_skill(session_factory) -> uuid.UUID:
    async with session_factory() as db:
        skill = Skill(slug="py-basics", title="Основы Python", category="Языки")
        db.add(skill)
        await db.commit()
        await db.refresh(skill)
        return skill.id


@pytest_asyncio.fixture
async def goal_profession(auth_client: AsyncClient, python_skill, session_factory):
    """Целевая профессия с навыком Python: подтверждать можно только в её карту."""
    async with session_factory() as db:
        profession = Profession(
            slug="python-goal",
            title="Разработчик на Python",
            direction="Разработка",
            description="Серверные приложения",
            status=ProfessionStatus.PUBLISHED,
            skills_count=1,
        )
        db.add(profession)
        await db.flush()
        db.add(
            ProfessionSkill(
                profession_id=profession.id,
                skill_id=python_skill,
                position=0,
                is_core=True,
            )
        )
        user = await db.scalar(select(User))
        user.target_profession_id = profession.id
        await db.commit()
        return profession.id


@pytest.mark.asyncio
async def test_apply_marks_mastered_with_source(
    auth_client: AsyncClient, goal_profession, python_skill, session_factory
):
    payload = {"skill_ids": [str(python_skill)], "source": "github", "self_score": 4}

    r = await auth_client.post("/api/v1/me/import/apply", json=payload)
    assert r.status_code == 200, r.text
    assert r.json()["total_mastered"] == 1
    assert r.json()["applied"] == [{"skill_id": str(python_skill), "slug": "py-basics"}]

    r = await auth_client.post("/api/v1/me/import/apply", json=payload)
    assert r.status_code == 200, r.text
    assert r.json()["total_mastered"] == 1

    async with session_factory() as db:
        rows = (await db.scalars(select(UserSkill))).all()
        assert len(rows) == 1
        assert rows[0].status == "mastered"
        assert rows[0].source == "github"
        assert rows[0].self_score == 4


@pytest.mark.asyncio
async def test_apply_without_goal_is_rejected(
    auth_client: AsyncClient, python_skill, session_factory
):
    """До выбора профессии подсказки — только предпросмотр, отметки не создаются."""
    r = await auth_client.post(
        "/api/v1/me/import/apply",
        json={"skill_ids": [str(python_skill)], "source": "github"},
    )

    assert r.status_code == 422, r.text
    assert "выберите профессию" in r.json()["detail"].lower()
    async with session_factory() as db:
        assert (await db.scalars(select(UserSkill))).all() == []


@pytest.mark.asyncio
async def test_apply_skill_outside_goal_is_rejected(
    auth_client: AsyncClient, goal_profession, session_factory
):
    async with session_factory() as db:
        extra = Skill(slug="k8s", title="Kubernetes", category="Инфраструктура")
        db.add(extra)
        await db.commit()
        await db.refresh(extra)
        extra_id = extra.id

    r = await auth_client.post(
        "/api/v1/me/import/apply",
        json={"skill_ids": [str(extra_id)], "source": "github"},
    )

    assert r.status_code == 422, r.text
    assert "k8s" in r.json()["detail"]
    async with session_factory() as db:
        assert (await db.scalars(select(UserSkill))).all() == []


@pytest.mark.asyncio
async def test_apply_unknown_skill_returns_404(auth_client: AsyncClient, goal_profession):
    r = await auth_client.post(
        "/api/v1/me/import/apply", json={"skill_ids": [str(uuid.uuid4())]}
    )
    assert r.status_code == 404, r.text


@pytest.mark.asyncio
async def test_import_requires_auth(client: AsyncClient):
    r = await client.post(
        "/api/v1/me/import/apply", json={"skill_ids": [str(uuid.uuid4())]}
    )
    assert r.status_code == 401, r.text


def test_stepik_course_signals_parse_titles():
    """Разбор ответа Stepik: заголовок курса + его описание как мягкий сигнал."""
    courses = [
        {
            "id": 63054,
            "title": "Интерактивный тренажер по SQL",
            "summary": "Практика SQL",
        },
        {"id": 67, "title": ""},
    ]

    fetched = importers_service._stepik_course_signals(courses)

    assert [s.title for s in fetched.signals] == [
        "Интерактивный тренажер по SQL",
        "Практика SQL",
    ]
    assert fetched.signals[0].url == "https://stepik.org/course/63054"
    assert fetched.scanned_items == 1
