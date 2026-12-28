"""Add workspace integrations, selected inbox, versioned approvals and audit."""

from alembic import op
from app.database import automation_tables

revision = "002"
down_revision = "001"


def upgrade():
    for table in automation_tables:
        table.create(op.get_bind(), checkfirst=True)


def downgrade():
    for table in reversed(automation_tables):
        table.drop(op.get_bind(), checkfirst=True)
