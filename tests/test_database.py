import os
import pytest
from sqlalchemy import create_engine, inspect, text
from fastapi.testclient import TestClient
from app import create_app

def verify_database(url, monkeypatch):
    monkeypatch.setenv('RUN_MIGRATIONS','1')
    monkeypatch.delenv('OPENAI_API_KEY',raising=False)
    monkeypatch.delenv('ADMIN_EMAIL',raising=False)
    secret='test-secret-with-at-least-32-characters'
    with TestClient(create_app(url,secret)) as c:
        assert c.get('/health').status_code==200
        body={'email':'db-test@example.com','password':'test-password-123'}
        assert c.post('/auth/register',json=body).status_code==201
        token=c.post('/auth/login',json=body).json()['access_token']
        h={'Authorization':'Bearer '+token}
        assert c.post('/chat',headers=h,json={'question':'astronomy'}).json()['ticket_id']
    with TestClient(create_app(url,secret)) as c:
        assert len(c.get('/history',headers=h).json())==1
        assert len(c.get('/tickets',headers=h).json())==1
    engine=create_engine(url)
    with engine.connect() as conn:
        assert conn.execute(text('SELECT version_num FROM alembic_version')).scalar()=='0001'
        assert 'ix_messages_user_id_id' in {i['name'] for i in inspect(conn).get_indexes('messages')}
    engine.dispose()

def test_sqlite_migrations(tmp_path,monkeypatch):
    verify_database('sqlite:///'+str(tmp_path/'migration.db'),monkeypatch)

@pytest.mark.skipif(not os.getenv('TEST_POSTGRES_URL'),reason='Requires disposable PostgreSQL test database')
def test_postgres_migrations(monkeypatch):
    verify_database(os.environ['TEST_POSTGRES_URL'],monkeypatch)
