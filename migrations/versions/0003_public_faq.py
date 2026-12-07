"""Add explicit public FAQ visibility, private by default."""
from alembic import op
import sqlalchemy as sa
revision='0003'
down_revision='0002'
branch_labels=None
depends_on=None
def upgrade():
    if 'is_public' not in {c['name'] for c in sa.inspect(op.get_bind()).get_columns('faqs')}:
        op.add_column('faqs',sa.Column('is_public',sa.Boolean,nullable=False,server_default=sa.false()))
def downgrade():
    op.drop_column('faqs','is_public')
