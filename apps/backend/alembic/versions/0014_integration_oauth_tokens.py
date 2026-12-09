"""week6: OAuth-токены подключённых аккаунтов GitHub/Stepik

Revision ID: 0014
Revises: 0013
Create Date: 2026-12-10
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa

from alembic import op

revision: str = "0014"
down_revision: str | None = "0013"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Токены лежат только в зашифрованном виде (app/core/crypto.py)
    op.add_column("integrations", sa.Column("access_token", sa.Text(), nullable=True))
    op.add_column("integrations", sa.Column("refresh_token", sa.Text(), nullable=True))
    op.add_column(
        "integrations",
        sa.Column("token_expires_at", sa.DateTime(timezone=True), nullable=True),
    )
    # id аккаунта на стороне сервиса: логин/username пользователь может сменить
    op.add_column(
        "integrations", sa.Column("external_id", sa.String(64), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("integrations", "external_id")
    op.drop_column("integrations", "token_expires_at")
    op.drop_column("integrations", "refresh_token")
    op.drop_column("integrations", "access_token")
