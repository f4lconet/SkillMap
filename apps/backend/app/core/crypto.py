"""Симметричное шифрование токенов внешних сервисов (GitHub, Stepik).

Токены доступа лежат в БД только в зашифрованном виде: ключ выводится из
`TOKEN_ENCRYPTION_KEY`, а если он не задан — из `SECRET_KEY`. Смена ключа
делает старые токены нечитаемыми, и пользователь переподключает сервис.
"""

from __future__ import annotations

import base64
import hashlib
from functools import lru_cache

from cryptography.fernet import Fernet, InvalidToken

from app.core.config import get_settings


class TokenDecryptionError(Exception):
    """Токен сохранён другим ключом — нужно повторное подключение."""


@lru_cache
def _fernet(seed: str) -> Fernet:
    key = base64.urlsafe_b64encode(hashlib.sha256(seed.encode()).digest())
    return Fernet(key)


def _cipher() -> Fernet:
    settings = get_settings()
    return _fernet(settings.token_encryption_key or settings.secret_key)


def encrypt_token(raw: str | None) -> str | None:
    if not raw:
        return None
    return _cipher().encrypt(raw.encode()).decode()


def decrypt_token(value: str | None) -> str | None:
    if not value:
        return None
    try:
        return _cipher().decrypt(value.encode()).decode()
    except InvalidToken as exc:
        raise TokenDecryptionError from exc
