"""add demo user role

Revision ID: 606194b21e14
Revises: e6b91af2d704
Create Date: 2026-12-17 16:28:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "606194b21e14"
down_revision: Union[str, Sequence[str], None] = "e6b91af2d704"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    if op.get_bind().dialect.name == "postgresql":
        op.execute("ALTER TYPE role_type ADD VALUE 'DEMO_USER'")


def downgrade() -> None:
    """Downgrade schema."""
    # PostgreSQL does not support dropping a single enum value cleanly.
    # This downgrade is intentionally a no-op to avoid corrupting existing data.
    pass
