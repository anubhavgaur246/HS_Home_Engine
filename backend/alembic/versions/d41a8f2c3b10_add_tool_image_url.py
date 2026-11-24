"""add tool image url

Revision ID: d41a8f2c3b10
Revises: c8f73a21d04b
Create Date: 2026-11-23

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "d41a8f2c3b10"
down_revision: Union[str, Sequence[str], None] = "c8f73a21d04b"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("tools", sa.Column("image_url", sa.String(length=2048), nullable=True))


def downgrade() -> None:
    op.drop_column("tools", "image_url")
