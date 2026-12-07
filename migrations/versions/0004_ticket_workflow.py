"""Ticket priorities and persistent conversation threads."""
from alembic import op
import sqlalchemy as sa
revision='0004'
down_revision='0003'
branch_labels=None
depends_on=None

def upgrade():
    bind=op.get_bind()
    if 'priority' not in {c['name'] for c in sa.inspect(bind).get_columns('tickets')}:
        op.add_column('tickets',sa.Column('priority',sa.String(10),nullable=False,server_default='normal'))
    if 'ticket_events' not in sa.inspect(bind).get_table_names():
        op.create_table('ticket_events',sa.Column('id',sa.Integer,primary_key=True),sa.Column('ticket_id',sa.Integer,sa.ForeignKey('tickets.id'),nullable=False),sa.Column('author_id',sa.Integer,sa.ForeignKey('users.id'),nullable=False),sa.Column('body',sa.Text,nullable=False),sa.Column('created_at',sa.DateTime(timezone=True),nullable=False))
        op.create_index('ix_ticket_events_ticket_id','ticket_events',['ticket_id'])
def downgrade():
    raise RuntimeError('Downgrade disabled to preserve ticket conversations')
