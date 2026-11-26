"""add bug module fields

Revision ID: e6b91af2d704
Revises: d41a8f2c3b10
Create Date: 2026-11-24

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "e6b91af2d704"
down_revision: Union[str, Sequence[str], None] = "d41a8f2c3b10"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("Bugs", sa.Column("tool", sa.String(length=255), nullable=True))
    op.add_column("Bugs", sa.Column("severity", sa.String(length=50), nullable=True))
    op.add_column("Bugs", sa.Column("status", sa.String(length=50), nullable=True))


def downgrade() -> None:
    op.drop_column("Bugs", "status")
    op.drop_column("Bugs", "severity")
    op.drop_column("Bugs", "tool")
