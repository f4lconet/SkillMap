"""Тесты страницы «Интеграции»: OAuth-подключение аккаунтов GitHub/Stepik.

Проверяем:
  * подключение начинается со ссылки на страницу согласия сервиса;
  * callback проверяет подписанный `state`, сохраняет токен только в
    зашифрованном виде и делает первый импорт;
  * прогон импорта не меняет прогресс — только историю подсказок;
  * ручная отметка сохраняет комментарий и не пускает навыки вне цели.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlparse

import pytest
import pytest_asyncio
from fastapi import HTTPException
from httpx import AsyncClient
from sqlalchemy import select

from app.core.config import get_settings
from app.core.crypto import decrypt_token
from app.core.security import TokenError, decode_integration_state
from app.models import (
    ImportRun,
    Integration,
    Profession,
    ProfessionSkill,
    ProfessionStatus,
    Skill,
    User,
    UserSkill,
)
from app.services import account_oauth
from app.services import github_oauth as gh_service
from app.services import importers as importers_service
from app.services.import_mapping import LANGUAGE_CONFIDENCE, Signal
from app.services.importers import (
    FetchedSignals,
    GitHubAccountSnapshot,
    StepikAccountSnapshot,
)

GITHUB_REDIRECT = "http://localhost:8000/api/v1/auth/github/callback"
STEPIK_REDIRECT = "http://localhost:8000/api/v1/me/integrations/stepik/callback"
GITHUB_CALLBACK = "/api/v1/auth/github/callback"
STEPIK_CALLBACK = "/api/v1/me/integrations/stepik/callback"
ACCESS_TOKEN = "gho_test_token"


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
    """Профессия с навыком Python как цель: без неё подтверждать навыки нельзя."""
    async with session_factory() as db:
        profession = Profession(
            slug="py-goal",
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
        user = await db.scalar(select(User).where(User.email == "anna@example.ru"))
        user.target_profession_id = profession.id
        await db.commit()
        return profession.id


@pytest.fixture
def github_configured(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "github_client_id", "gh-client")
    monkeypatch.setattr(settings, "github_client_secret", "gh-secret")
    monkeypatch.setattr(settings, "github_redirect_uri", GITHUB_REDIRECT)


@pytest.fixture
def stepik_configured(monkeypatch):
    settings = get_settings()
    monkeypatch.setattr(settings, "stepik_client_id", "stepik-client")
    monkeypatch.setattr(settings, "stepik_client_secret", "stepik-secret")
    monkeypatch.setattr(settings, "stepik_redirect_uri", STEPIK_REDIRECT)


def _stub_github_account(monkeypatch, signals, login="octocat", token=ACCESS_TOKEN):
    async def fake_exchange(source: str, code: str) -> account_oauth.OAuthTokens:
        assert (source, code) == ("github", "gh-code")
        return account_oauth.OAuthTokens(access_token=token)

    async def fake_snapshot(access_token: str) -> GitHubAccountSnapshot:
        assert access_token == token
        return GitHubAccountSnapshot(
            login=login,
            provider_id="583231",
            display_name="The Octocat",
            avatar_url="https://avatars.example/octocat.png",
            fetched=FetchedSignals(signals=list(signals), scanned_items=8),
        )

    monkeypatch.setattr(account_oauth, "exchange_code", fake_exchange)
    monkeypatch.setattr(
        importers_service, "fetch_github_account_snapshot", fake_snapshot
    )


def _stub_stepik_account(
    monkeypatch, signals, username="Анна Соколова", token="stepik-token"
):
    async def fake_exchange(source: str, code: str) -> account_oauth.OAuthTokens:
        assert (source, code) == ("stepik", "stepik-code")
        return account_oauth.OAuthTokens(access_token="stepik-token", refresh_token="r1")

    async def fake_snapshot(access_token: str) -> StepikAccountSnapshot:
        assert access_token == token
        return StepikAccountSnapshot(
            username=username,
            provider_id="42",
            display_name=username,
            fetched=FetchedSignals(signals=list(signals), scanned_items=2),
        )

    monkeypatch.setattr(account_oauth, "exchange_code", fake_exchange)
    monkeypatch.setattr(
        importers_service, "fetch_stepik_account_snapshot", fake_snapshot
    )


async def _state_of(auth_client: AsyncClient, source: str) -> str:
    r = await auth_client.get(f"/api/v1/me/integrations/{source}/connect")
    assert r.status_code == 200, r.text
    url = r.json()["authorize_url"]
    return parse_qs(urlparse(url).query)["state"][0]


def _callback_url(source: str) -> str:
    # GitHub использует общий с входом callback: поток определяется по `state`.
    return GITHUB_CALLBACK if source == "github" else STEPIK_CALLBACK


PYTHON_SIGNAL = Signal(
    "github", "Python", confidence=LANGUAGE_CONFIDENCE, context="octocat/portfolio"
)


@pytest.mark.asyncio
async def test_integrations_start_disconnected(auth_client: AsyncClient):
    r = await auth_client.get("/api/v1/me/integrations")

    assert r.status_code == 200, r.text
    connections = r.json()["connections"]
    assert [c["source"] for c in connections] == ["github", "stepik"]
    assert all(c["connected"] is False for c in connections)
    assert all(c["last_run"] is None for c in connections)


@pytest.mark.asyncio
async def test_connect_url_points_to_github_consent(
    auth_client: AsyncClient, github_configured
):
    r = await auth_client.get("/api/v1/me/integrations/github/connect")

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["source"] == "github"
    url = urlparse(body["authorize_url"])
    assert url.netloc == "github.com"
    query = parse_qs(url.query)
    assert query["client_id"] == ["gh-client"]
    assert query["redirect_uri"] == [GITHUB_REDIRECT]
    # Только чтение: write-доступ к репозиториям (public_repo) не запрашиваем
    assert query["scope"] == ["read:user user:email"]

    user_id, source = decode_integration_state(query["state"][0])
    assert source == "github"
    assert str(user_id)


@pytest.mark.asyncio
async def test_connect_without_credentials_returns_501(
    auth_client: AsyncClient, monkeypatch
):
    # Пустые значения вместо локальных креденшелов из .env
    settings = get_settings()
    monkeypatch.setattr(settings, "stepik_client_id", "")
    monkeypatch.setattr(settings, "stepik_client_secret", "")

    r = await auth_client.get("/api/v1/me/integrations/stepik/connect")

    assert r.status_code == 501, r.text
    assert "не настроен" in r.json()["detail"].lower()


@pytest.mark.asyncio
async def test_callback_links_account_and_imports(
    auth_client: AsyncClient,
    client: AsyncClient,
    github_configured,
    python_skill,
    session_factory,
    monkeypatch,
):
    _stub_github_account(monkeypatch, [PYTHON_SIGNAL])
    state = await _state_of(auth_client, "github")

    r = await client.get(
        _callback_url("github"), params={"state": state, "code": "gh-code"}
    )

    assert r.status_code == 302, r.text
    assert r.headers["location"].endswith("/integrations?connected=github")

    async with session_factory() as db:
        integration = await db.scalar(select(Integration))
        assert integration is not None
        assert integration.account == "octocat"
        assert integration.external_id == "583231"
        assert integration.access_token != ACCESS_TOKEN  # токен зашифрован
        assert decrypt_token(integration.access_token) == ACCESS_TOKEN
        assert integration.settings["display_name"] == "The Octocat"

        run = await db.scalar(select(ImportRun))
        assert run is not None
        assert run.scanned_items == 8
        assert [s["slug"] for s in run.suggestions] == ["py-basics"]

        # импорт не пишет прогресс — только подсказки
        assert (await db.scalars(select(UserSkill))).all() == []


@pytest.mark.asyncio
async def test_github_login_callback_still_logs_in(
    client: AsyncClient, github_configured, monkeypatch
):
    async def fake_login(db, code):
        assert code == "gh-code"
        return None, "access-token", "refresh-token"

    monkeypatch.setattr(gh_service, "login_or_register_via_github", fake_login)

    r = await client.get(
        GITHUB_CALLBACK, params={"state": "plain-login-state", "code": "gh-code"}
    )

    assert r.status_code in (302, 307), r.text
    assert "/auth/callback" in r.headers["location"]
    assert "access_token=access-token" in r.headers["location"]


@pytest.mark.asyncio
async def test_callback_rejects_tampered_state(
    auth_client: AsyncClient,
    client: AsyncClient,
    github_configured,
    session_factory,
    monkeypatch,
):
    _stub_github_account(monkeypatch, [PYTHON_SIGNAL])
    state = await _state_of(auth_client, "github")

    r = await client.get(
        _callback_url("github"), params={"state": state + "x", "code": "gh-code"}
    )

    assert r.status_code == 302, r.text
    assert "integration_error=state" in r.headers["location"]
    async with session_factory() as db:
        assert (await db.scalars(select(Integration))).all() == []


@pytest.mark.asyncio
async def test_callback_reports_denied_access(
    auth_client: AsyncClient, client: AsyncClient, github_configured
):
    state = await _state_of(auth_client, "github")

    r = await client.get(
        _callback_url("github"), params={"state": state, "error": "access_denied"}
    )

    assert r.status_code == 302, r.text
    assert "integration_error=denied" in r.headers["location"]


@pytest.mark.asyncio
async def test_connection_state_survives_reload(
    auth_client: AsyncClient,
    client: AsyncClient,
    github_configured,
    python_skill,
    monkeypatch,
):
    _stub_github_account(monkeypatch, [PYTHON_SIGNAL])
    state = await _state_of(auth_client, "github")
    await client.get(
        _callback_url("github"), params={"state": state, "code": "gh-code"}
    )

    r = await auth_client.get("/api/v1/me/integrations")

    github, stepik = r.json()["connections"]
    assert github["connected"] is True
    assert github["account"] == "octocat"
    assert github["display_name"] == "The Octocat"
    assert github["last_synced_at"] is not None
    assert github["last_run"]["scanned_items"] == 8
    assert stepik["connected"] is False


@pytest.mark.asyncio
async def test_each_service_keeps_its_own_last_import(
    auth_client: AsyncClient,
    client: AsyncClient,
    github_configured,
    stepik_configured,
    python_skill,
    session_factory,
    monkeypatch,
):
    """Импорт Stepik не перекрывает результаты GitHub — у каждого свой прогон."""
    _stub_github_account(monkeypatch, [PYTHON_SIGNAL])
    _stub_stepik_account(
        monkeypatch, [Signal("stepik", "Python", confidence=0.6, context="Курс")]
    )

    async def fake_exchange(source: str, code: str) -> account_oauth.OAuthTokens:
        if source == "github":
            assert code == "gh-code"
            return account_oauth.OAuthTokens(access_token=ACCESS_TOKEN)
        assert (source, code) == ("stepik", "stepik-code")
        return account_oauth.OAuthTokens(
            access_token="stepik-token", refresh_token="r1"
        )

    monkeypatch.setattr(account_oauth, "exchange_code", fake_exchange)

    await client.get(
        _callback_url("github"),
        params={"state": await _state_of(auth_client, "github"), "code": "gh-code"},
    )
    await client.get(
        _callback_url("stepik"),
        params={
            "state": await _state_of(auth_client, "stepik"),
            "code": "stepik-code",
        },
    )

    github, stepik = (await auth_client.get("/api/v1/me/integrations")).json()[
        "connections"
    ]

    assert github["connected"] is True and stepik["connected"] is True
    assert github["last_run"]["source"] == "github"
    assert github["last_run"]["scanned_items"] == 8
    assert stepik["last_run"]["source"] == "stepik"
    assert stepik["last_run"]["scanned_items"] == 2
    assert github["last_run"]["id"] != stepik["last_run"]["id"]

    async with session_factory() as db:
        runs = (await db.scalars(select(ImportRun))).all()
    assert sorted(run.source for run in runs) == ["github", "stepik"]


@pytest.mark.asyncio
async def test_sync_reuses_stored_token_and_keeps_history(
    auth_client: AsyncClient,
    client: AsyncClient,
    github_configured,
    python_skill,
    session_factory,
    monkeypatch,
):
    _stub_github_account(monkeypatch, [PYTHON_SIGNAL])
    state = await _state_of(auth_client, "github")
    connected = await client.get(
        _callback_url("github"), params={"state": state, "code": "gh-code"}
    )
    assert connected.status_code == 302, connected.text
    first_run = (
        await auth_client.get("/api/v1/me/integrations/github/last-import")
    ).json()

    r = await auth_client.post("/api/v1/me/integrations/github/sync")

    assert r.status_code == 200, r.text
    assert r.json()["run"]["scanned_items"] == 8
    assert r.json()["run"]["id"] != first_run["id"]
    async with session_factory() as db:
        assert len((await db.scalars(select(ImportRun))).all()) == 2


@pytest.mark.asyncio
async def test_stepik_callback_links_account(
    auth_client: AsyncClient,
    client: AsyncClient,
    stepik_configured,
    python_skill,
    session_factory,
    monkeypatch,
):
    _stub_stepik_account(
        monkeypatch,
        [Signal("stepik", "Python: основы и применение", confidence=0.6, context="Курс")],
    )
    state = await _state_of(auth_client, "stepik")

    r = await client.get(
        _callback_url("stepik"), params={"state": state, "code": "stepik-code"}
    )

    assert r.status_code == 302, r.text
    assert r.headers["location"].endswith("/integrations?connected=stepik")
    async with session_factory() as db:
        integration = await db.scalar(select(Integration))
        assert integration is not None
        assert integration.source == "stepik"
        assert integration.account == "Анна Соколова"
        assert decrypt_token(integration.refresh_token) == "r1"


@pytest.mark.asyncio
async def test_sync_refreshes_expired_stepik_token(
    auth_client: AsyncClient,
    client: AsyncClient,
    stepik_configured,
    python_skill,
    session_factory,
    monkeypatch,
):
    _stub_stepik_account(monkeypatch, [Signal("stepik", "Python", confidence=0.6)])
    state = await _state_of(auth_client, "stepik")
    await client.get(
        _callback_url("stepik"), params={"state": state, "code": "stepik-code"}
    )

    async with session_factory() as db:
        integration = await db.scalar(select(Integration))
        integration.token_expires_at = datetime.now(UTC) - timedelta(minutes=1)
        await db.commit()

    async def fake_refresh(source: str, refresh_token: str):
        assert (source, refresh_token) == ("stepik", "r1")
        return account_oauth.OAuthTokens(
            access_token="stepik-token-2", refresh_token="r2"
        )

    monkeypatch.setattr(account_oauth, "refresh_access_token", fake_refresh)
    _stub_stepik_account(
        monkeypatch,
        [Signal("stepik", "Python", confidence=0.6)],
        token="stepik-token-2",
    )

    r = await auth_client.post("/api/v1/me/integrations/stepik/sync")

    assert r.status_code == 200, r.text
    async with session_factory() as db:
        integration = await db.scalar(select(Integration))
        assert decrypt_token(integration.access_token) == "stepik-token-2"
        assert decrypt_token(integration.refresh_token) == "r2"


@pytest.mark.asyncio
async def test_sync_without_connection_returns_404(auth_client: AsyncClient):
    r = await auth_client.post("/api/v1/me/integrations/github/sync")
    assert r.status_code == 404, r.text
    assert r.json()["detail"] == "Сервис не подключён"


@pytest.mark.asyncio
async def test_disconnect_keeps_confirmed_skills(
    auth_client: AsyncClient,
    client: AsyncClient,
    github_configured,
    python_skill,
    goal_profession,
    monkeypatch,
):
    await auth_client.post(
        "/api/v1/me/import/apply",
        json={"skill_ids": [str(python_skill)], "source": "github"},
    )
    _stub_github_account(monkeypatch, [PYTHON_SIGNAL])
    state = await _state_of(auth_client, "github")
    await client.get(
        _callback_url("github"), params={"state": state, "code": "gh-code"}
    )

    r = await auth_client.delete("/api/v1/me/integrations/github")

    assert r.status_code == 204, r.text
    state = (await auth_client.get("/api/v1/me/integrations")).json()["connections"][0]
    assert state["connected"] is False
    assert state["last_run"] is None

    skills = (await auth_client.get("/api/v1/me/skills")).json()
    assert [s["status"] for s in skills] == ["mastered"]


@pytest.mark.asyncio
async def test_failed_import_is_not_saved(
    auth_client: AsyncClient,
    client: AsyncClient,
    github_configured,
    session_factory,
    monkeypatch,
):
    async def fake_exchange(source: str, code: str) -> account_oauth.OAuthTokens:
        return account_oauth.OAuthTokens(access_token=ACCESS_TOKEN)

    async def fake_snapshot(access_token: str) -> GitHubAccountSnapshot:
        raise HTTPException(502, "GitHub ограничил частоту запросов")

    monkeypatch.setattr(account_oauth, "exchange_code", fake_exchange)
    monkeypatch.setattr(
        importers_service, "fetch_github_account_snapshot", fake_snapshot
    )
    state = await _state_of(auth_client, "github")

    r = await client.get(
        _callback_url("github"), params={"state": state, "code": "gh-code"}
    )

    assert r.status_code == 302, r.text
    assert "integration_error=exchange" in r.headers["location"]
    async with session_factory() as db:
        assert (await db.scalars(select(Integration))).all() == []
        assert (await db.scalars(select(ImportRun))).all() == []


@pytest.mark.asyncio
async def test_last_import_returns_null_before_first_run(auth_client: AsyncClient):
    r = await auth_client.get("/api/v1/me/integrations/github/last-import")
    assert r.status_code == 200, r.text
    assert r.json() is None


@pytest.mark.asyncio
async def test_last_import_returns_saved_run(
    auth_client: AsyncClient,
    client: AsyncClient,
    github_configured,
    python_skill,
    monkeypatch,
):
    _stub_github_account(monkeypatch, [PYTHON_SIGNAL])
    state = await _state_of(auth_client, "github")
    await client.get(
        _callback_url("github"), params={"state": state, "code": "gh-code"}
    )

    r = await auth_client.get("/api/v1/me/integrations/github/last-import")

    assert r.status_code == 200, r.text
    assert [s["slug"] for s in r.json()["suggestions"]] == ["py-basics"]


@pytest.mark.asyncio
async def test_integrations_require_auth(client: AsyncClient):
    r = await client.get("/api/v1/me/integrations")
    assert r.status_code == 401, r.text


@pytest.mark.asyncio
async def test_state_of_other_source_is_rejected(
    auth_client: AsyncClient, client: AsyncClient, github_configured
):
    state = await _state_of(auth_client, "github")

    r = await client.get(
        _callback_url("stepik"), params={"state": state, "code": "x"}
    )

    assert r.status_code == 302, r.text
    assert "integration_error=state" in r.headers["location"]


def test_state_is_signed_and_decodable():
    user_id = uuid.uuid4()
    from app.core.security import create_integration_state

    state = create_integration_state(user_id, "github")

    assert decode_integration_state(state) == (user_id, "github")
    with pytest.raises(TokenError):
        decode_integration_state(state + "x")


def test_integration_state_is_recognised_by_prefix_only():
    """`state` входа — случайная строка, поэтому её нельзя спутать с нашей."""
    from app.core.security import (
        create_integration_state,
        is_integration_state,
        new_login_state,
    )

    assert is_integration_state(create_integration_state(uuid.uuid4(), "stepik"))
    assert not is_integration_state(new_login_state())
    assert not is_integration_state("")
    assert not is_integration_state(None)


@pytest.mark.asyncio
async def test_manual_skill_saves_note(
    auth_client: AsyncClient, sample_skill_id, session_factory, professions
):
    async with session_factory() as db:
        user = await db.scalar(select(User).where(User.email == "anna@example.ru"))
        user.target_profession_id = professions["python-developer"]
        await db.commit()

    r = await auth_client.post(
        "/api/v1/me/skills/manual",
        json={
            "skill_id": str(sample_skill_id),
            "status": "learning",
            "note": "Курс «Python для начинающих»",
        },
    )

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["status"] == "learning"
    assert body["note"] == "Курс «Python для начинающих»"
    assert body["source"] is None

    async with session_factory() as db:
        row = await db.scalar(select(UserSkill))
        assert row is not None
        assert row.note == "Курс «Python для начинающих»"
        assert row.source is None


@pytest.mark.asyncio
async def test_manual_skill_outside_goal_is_rejected(
    auth_client: AsyncClient, sample_skill_id, session_factory, professions
):
    async with session_factory() as db:
        user = await db.scalar(select(User).where(User.email == "anna@example.ru"))
        user.target_profession_id = professions["data-analyst"]
        await db.commit()

    r = await auth_client.post(
        "/api/v1/me/skills/manual", json={"skill_id": str(sample_skill_id)}
    )

    assert r.status_code == 422, r.text
    assert r.json()["detail"] == "Навык не относится к вашей цели"


@pytest.mark.asyncio
async def test_manual_skill_requires_auth(client: AsyncClient):
    r = await client.post(
        "/api/v1/me/skills/manual", json={"skill_id": str(uuid.uuid4())}
    )
    assert r.status_code == 401, r.text


@pytest.mark.asyncio
async def test_github_account_snapshot_uses_token_and_own_repos(monkeypatch):
    repos = [
        {
            "full_name": "octocat/portfolio-website",
            "html_url": "https://github.com/octocat/portfolio-website",
            "language": "TypeScript",
            "topics": ["react", "nextjs"],
        },
        {
            "full_name": "octocat/repo-search",
            "html_url": "https://github.com/octocat/repo-search",
            "language": "Python",
            "topics": [],
        },
        {"full_name": "octocat/forked", "fork": True, "language": "Go", "topics": []},
        {"full_name": "octocat/old", "archived": True, "language": "Go", "topics": []},
    ]
    seen: list[tuple[str, dict]] = []

    async def fake_get_json(url, **kwargs):
        seen.append((url, kwargs.get("headers") or {}))
        if url.endswith("/repos"):
            return repos
        return {"id": 1, "login": "octocat", "name": "The Octocat"}

    monkeypatch.setattr(importers_service, "_get_json", fake_get_json)

    snapshot = await importers_service.fetch_github_account_snapshot("token-1")

    assert snapshot.login == "octocat"
    assert snapshot.provider_id == "1"
    assert snapshot.fetched.scanned_items == 2
    assert {signal.title for signal in snapshot.fetched.signals} == {
        "TypeScript",
        "Python",
        "react",
        "nextjs",
    }
    topic = next(s for s in snapshot.fetched.signals if s.title == "react")
    assert topic.context == "octocat/portfolio-website"
    assert all(headers.get("Authorization") == "Bearer token-1" for _, headers in seen)
    assert any(url.endswith("/user/repos") for url, _ in seen)


@pytest.mark.asyncio
async def test_stepik_account_snapshot_reads_enrolled_courses(monkeypatch):
    async def fake_get_json(url, **kwargs):
        if url.endswith("/stepics/1"):
            return {"users": [42], "profiles": [{"full_name": "Анна Соколова"}]}
        if url.endswith("/user-courses"):
            return {
                "user-courses": [{"course": 67}, {"course": 512}],
                "meta": {"has_next": False},
            }
        return {
            "courses": [
                {"id": 67, "title": "Python: основы"},
                {"id": 512, "title": "SQL"},
            ]
        }

    monkeypatch.setattr(importers_service, "_get_json", fake_get_json)

    snapshot = await importers_service.fetch_stepik_account_snapshot("stepik-token")

    assert snapshot.username == "Анна Соколова"
    assert snapshot.provider_id == "42"
    assert snapshot.fetched.scanned_items == 2
    assert {signal.title for signal in snapshot.fetched.signals} == {
        "Python: основы",
        "SQL",
    }
