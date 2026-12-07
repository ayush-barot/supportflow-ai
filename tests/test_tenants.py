import os
import pytest
from fastapi.testclient import TestClient
from app import create_app

def verify_isolation(url,monkeypatch):
    monkeypatch.delenv('OPENAI_API_KEY',raising=False)
    monkeypatch.delenv('ADMIN_EMAIL',raising=False)
    monkeypatch.setenv('RUN_MIGRATIONS','1')
    c=TestClient(create_app(url,'test-secret-with-at-least-32-characters'))
    def signup(slug,email,owner=False):
        body={'workspace':slug,'email':email,'password':'test-password-123'}
        if owner: body['name']=slug
        assert c.post('/businesses' if owner else '/auth/register',json=body).status_code==201
        body.pop('name',None)
        token=c.post('/auth/login',json=body).json()['access_token']
        return {'Authorization':'Bearer '+token}
    a=signup('alpha-test','alpha-owner@example.com',True)
    b=signup('beta-test','beta-owner@example.com',True)
    ac=signup('alpha-test','alpha-customer@example.com')
    bc=signup('beta-test','beta-customer@example.com')
    assert c.get('/me',headers=a).json()['admin']
    assert not c.get('/me',headers=ac).json()['admin']
    faq={'question':'What is the zephyr policy?','answer':'Alpha private policy'}
    assert c.post('/faqs',headers=a,json=faq).status_code==201
    assert c.get('/faqs',headers=b).json()==[]
    assert c.post('/chat',headers=ac,json={'question':'zephyr'}).json()['answer']==faq['answer']
    result=c.post('/chat',headers=bc,json={'question':'zephyr'}).json()
    assert result['mode']=='unresolved'
    assert 'Alpha private policy' not in result['answer']
    t=result['ticket_id']
    assert c.get('/tickets',headers=a).json()==[]
    assert c.patch(f'/tickets/{t}',headers=a,json={'status':'resolved','reply':'wrong'}).status_code==404
    assert c.patch(f'/tickets/{t}',headers=b,json={'status':'resolved','reply':'ok'}).status_code==200
    assert c.get('/analytics',headers=a).json()['resolved_tickets']==0
    assert c.get('/analytics',headers=b).json()['resolved_tickets']==1
    assert c.get('/history',headers=bc).json()[0]['mode']=='unresolved'
    assert c.post('/auth/login',json={'workspace':'beta-test','email':'alpha-owner@example.com','password':'test-password-123'}).status_code==401

def test_isolation_sqlite(tmp_path,monkeypatch):
    verify_isolation('sqlite:///'+str(tmp_path/'tenant.db'),monkeypatch)

@pytest.mark.skipif(not os.getenv('TEST_POSTGRES_URL'),reason='Disposable PostgreSQL required')
def test_isolation_postgres(monkeypatch):
    verify_isolation(os.environ['TEST_POSTGRES_URL'],monkeypatch)
