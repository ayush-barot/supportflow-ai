"""Initial support schema, including indexes.

Existing prototype databases may be adopted if their tables match this baseline.
"""
from alembic import op
import sqlalchemy as sa

revision='0001'
down_revision=None
branch_labels=None
depends_on=None

def upgrade():
    inspector=sa.inspect(op.get_bind())
    existing=set(inspector.get_table_names())
    expected={'users','faqs','messages','tickets'}
    if existing & expected and not expected <= existing:
        raise RuntimeError('Partial prototype schema; inspect and repair before migrating')
    if not expected <= existing:
        op.create_table('users',sa.Column('id',sa.Integer,primary_key=True),sa.Column('email',sa.String(254),nullable=False,unique=True),sa.Column('password',sa.String(200),nullable=False))
        op.create_table('faqs',sa.Column('id',sa.Integer,primary_key=True),sa.Column('question',sa.Text,nullable=False),sa.Column('answer',sa.Text,nullable=False))
        op.create_table('messages',sa.Column('id',sa.Integer,primary_key=True),sa.Column('user_id',sa.Integer,sa.ForeignKey('users.id'),nullable=False),sa.Column('question',sa.Text,nullable=False),sa.Column('answer',sa.Text,nullable=False),sa.Column('mode',sa.String(30),nullable=False))
        op.create_table('tickets',sa.Column('id',sa.Integer,primary_key=True),sa.Column('user_id',sa.Integer,sa.ForeignKey('users.id'),nullable=False),sa.Column('subject',sa.Text,nullable=False),sa.Column('status',sa.String(20),nullable=False),sa.Column('reply',sa.Text,nullable=False))
    for table, name, columns in [('messages','ix_messages_user_id_id',['user_id','id']),('tickets','ix_tickets_user_id_id',['user_id','id']),('tickets','ix_tickets_status',['status'])]:
        if name not in {i['name'] for i in sa.inspect(op.get_bind()).get_indexes(table)}:
            op.create_index(name,table,columns)

def downgrade():
    raise RuntimeError('Baseline downgrade is intentionally disabled to prevent data loss')
