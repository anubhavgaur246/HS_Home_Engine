"""add demo url columns to tools table

Revision ID: add_demo_urls_to_tools
Revises: 606194b21e14
Create Date: 2026-12-21 06:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "add_demo_urls_to_tools"
down_revision: Union[str, Sequence[str], None] = "606194b21e14"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column("tools", sa.Column("demo_link", sa.String(255), nullable=True))


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_column("tools", "demo_link")
