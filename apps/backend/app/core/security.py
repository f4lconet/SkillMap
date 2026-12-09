import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError

from app.core.config import get_settings

_hasher = PasswordHasher()
# Фиктивный хеш: выравнивает время ответа, когда пользователь не найден
DUMMY_HASH = _hasher.hash("dummy-password-for-timing-only")

ALGORITHM = "HS256"


class TokenError(Exception):
    """Токен недействителен, просрочен или неверного типа."""


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerificationError, InvalidHashError):
        return False


def needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


def create_access_token(user_id: uuid.UUID, role: str) -> str:
    settings = get_settings()
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "role": role,
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_minutes),
    }
    return jwt.encode(payload, settings.secret_key, algorithm=ALGORITHM)


def decode_access_token(token: str) -> dict:
    try:
        payload = jwt.decode(
            token,
            get_settings().secret_key,
            algorithms=[ALGORITHM],
            options={"require": ["sub", "exp", "type"]},
        )
    except jwt.PyJWTError as exc:
        raise TokenError from exc
    if payload.get("type") != "access":
        raise TokenError
    return payload


INTEGRATION_STATE_TYPE = "integration_state"
INTEGRATION_STATE_MINUTES = 15
# Префикс отделяет `state` подключения от случайного `state` входа через GitHub,
# поэтому поток распознаётся по контракту, а не по форме строки.
INTEGRATION_STATE_PREFIX = "sm-integration."

# Длина случайного `state` для входа через OAuth-провайдера
LOGIN_STATE_BYTES = 16


def new_login_state() -> str:
    """Случайный `state` для входа: значение не хранится, проверяется формат."""
    return secrets.token_urlsafe(LOGIN_STATE_BYTES)


def create_integration_state(user_id: uuid.UUID, source: str) -> str:
    """Подписанный `state` для OAuth-подключения сервиса (CSRF + кто подключает).

    GitHub и Stepik возвращают его без изменений в callback, поэтому состояние
    не нужно хранить в БД: подпись проверяется при возврате пользователя.
    """
    now = datetime.now(UTC)
    payload = {
        "sub": str(user_id),
        "source": source,
        "type": INTEGRATION_STATE_TYPE,
        "iat": now,
        "exp": now + timedelta(minutes=INTEGRATION_STATE_MINUTES),
    }
    token = jwt.encode(payload, get_settings().secret_key, algorithm=ALGORITHM)
    return f"{INTEGRATION_STATE_PREFIX}{token}"


def is_integration_state(state: str | None) -> bool:
    """Наш ли это `state`: префикс ставится только при подключении сервиса."""
    return bool(state) and state.startswith(INTEGRATION_STATE_PREFIX)


def decode_integration_state(token: str) -> tuple[uuid.UUID, str]:
    """Возвращает `(user_id, source)`; `TokenError` — состояние не наше или истекло."""
    raw = token.removeprefix(INTEGRATION_STATE_PREFIX)
    try:
        payload = jwt.decode(
            raw,
            get_settings().secret_key,
            algorithms=[ALGORITHM],
            options={"require": ["sub", "exp", "type", "source"]},
        )
    except jwt.PyJWTError as exc:
        raise TokenError from exc
    if payload.get("type") != INTEGRATION_STATE_TYPE:
        raise TokenError
    try:
        return uuid.UUID(payload["sub"]), str(payload["source"])
    except (ValueError, TypeError, KeyError) as exc:
        raise TokenError from exc


def hash_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def generate_opaque_token() -> tuple[str, str]:
    """Случайный токен для refresh и сброса пароля: (сырой, хеш для базы)."""
    raw = secrets.token_urlsafe(48)
    return raw, hash_token(raw)
