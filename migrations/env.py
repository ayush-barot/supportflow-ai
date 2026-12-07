import os
from alembic import context
from sqlalchemy import create_engine
from app import Base

config=context.config
def migrate(connection):
    context.configure(connection=connection,target_metadata=Base.metadata,compare_type=True)
    with context.begin_transaction():
        context.run_migrations()

if context.is_offline_mode():
    raise RuntimeError('Offline migration generation is not supported by this baseline')
elif config.attributes.get('connection') is not None:
    migrate(config.attributes['connection'])
else:
    url=os.environ.get('DATABASE_URL','sqlite:///supportflow.db')
    if url.startswith('postgres://'): url='postgresql+psycopg://'+url[len('postgres://'):]
    if url.startswith('postgresql://'): url='postgresql+psycopg://'+url[len('postgresql://'):]
    with create_engine(url).connect() as connection:
        migrate(connection)
