from fastapi.testclient import TestClient
from app import create_app

def test_email_only_authentication(tmp_path,monkeypatch):
    monkeypatch.delenv('ADMIN_EMAIL',raising=False)
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'auth.db'),'test-secret-with-at-least-32-characters'))
    customer={'email':'simple@example.com','password':'test-password-123'}
    assert c.post('/auth/register',json=customer).status_code==201
    assert c.post('/auth/register',json=customer).status_code==409
    token=c.post('/auth/login',json=customer).json()['access_token']
    assert c.get('/me',headers={'Authorization':'Bearer '+token}).json()['workspace']=='demo'
    owner={'email':'owner@example.com','password':'owner-password-123','workspace':'existing-business','name':'Existing Business'}
    assert c.post('/businesses',json=owner).status_code==201
    login={'email':owner['email'].upper(),'password':owner['password']}
    token=c.post('/auth/login',json=login).json()['access_token']
    me=c.get('/me',headers={'Authorization':'Bearer '+token}).json()
    assert me['workspace']=='existing-business' and me['admin']
    assert c.post('/auth/login',json={**login,'workspace':'demo'}).status_code==401
    assert c.post('/auth/login',json={**login,'password':'wrong'}).status_code==401
