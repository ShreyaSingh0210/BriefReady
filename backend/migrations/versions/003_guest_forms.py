"""Isolate short-lived guest invitations from account projects."""

from alembic import op

from app.database import guest_forms

revision = "003"
down_revision = "002"


def upgrade():
    guest_forms.create(op.get_bind(), checkfirst=True)


def downgrade():
    guest_forms.drop(op.get_bind(), checkfirst=True)
