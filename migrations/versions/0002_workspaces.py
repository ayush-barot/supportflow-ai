"""Introduce workspace ownership; retain globally unique account emails."""
from alembic import op
import sqlalchemy as sa
revision='0002'
down_revision='0001'
branch_labels=None
depends_on=None

def upgrade():
    connection=op.get_bind()
    inspector=sa.inspect(connection)
    if 'businesses' not in inspector.get_table_names():
        business=op.create_table('businesses',sa.Column('id',sa.Integer,primary_key=True),sa.Column('slug',sa.String(64),nullable=False,unique=True),sa.Column('name',sa.String(120),nullable=False))
        op.bulk_insert(business,[{'id':1,'slug':'demo','name':'Demo Store'}])
        if connection.dialect.name=='postgresql':
            connection.execute(sa.text("SELECT setval(pg_get_serial_sequence('businesses','id'), 1)"))
    demo_id=connection.execute(sa.text("SELECT id FROM businesses WHERE slug='demo'")).scalar_one()
    # SQLite cannot add a REFERENCES column with a non-null default while foreign keys are enabled.
    # Add nullable FK, backfill all existing rows. Application always supplies ownership.
    for table in ('users','faqs'):
        columns={c['name'] for c in sa.inspect(connection).get_columns(table)}
        if 'business_id' not in columns:
            if connection.dialect.name=='sqlite':
                op.execute(sa.text(f'ALTER TABLE {table} ADD COLUMN business_id INTEGER REFERENCES businesses(id)'))
            else:
                op.add_column(table,sa.Column('business_id',sa.Integer,sa.ForeignKey('businesses.id'),nullable=True))
            connection.execute(sa.text(f'UPDATE {table} SET business_id=:id WHERE business_id IS NULL'),{'id':demo_id})
            if connection.dialect.name!='sqlite':
                op.alter_column(table,'business_id',nullable=False)
            op.create_index(f'ix_{table}_business_id',table,['business_id'])
    if 'is_admin' not in {c['name'] for c in sa.inspect(connection).get_columns('users')}:
        op.add_column('users',sa.Column('is_admin',sa.Boolean,nullable=False,server_default=sa.false()))

def downgrade():
    raise RuntimeError('Workspace downgrade is disabled to prevent ownership loss')
