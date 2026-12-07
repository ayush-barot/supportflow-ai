from fastapi.testclient import TestClient
from app import create_app

def test_workflow(tmp_path, monkeypatch):
    monkeypatch.delenv('OPENAI_API_KEY',raising=False)
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'test.db'),'test-secret-with-at-least-32-characters'))
    assert c.get('/health').status_code==200
    def signup(email):
        body={'email':email,'password':'test-password-123'}
        assert c.post('/auth/register',json=body).status_code==201
        assert c.post('/auth/register',json=body).status_code==409
        token=c.post('/auth/login',json=body).json()['access_token']
        return {'Authorization':'Bearer '+token}
    a=signup('a@example.com'); b=signup('b@example.com')
    assert c.post('/chat',json={'question':'refund policy'}).status_code in (401,403)
    assert c.post('/chat',headers=a,json={'question':'refund policy'}).json()['mode']=='faq'
    assert c.post('/chat',headers=a,json={'question':'astronomy'}).json()['mode']=='unresolved'
    assert len(c.get('/history',headers=a).json())==2
    assert c.get('/history',headers=b).json()==[]
    assert c.post('/auth/login',json={'email':'a@example.com','password':'wrong-password'}).status_code==401
    assert c.post('/chat',headers=a,json={'question':''}).status_code==422

def test_tickets_and_admin(tmp_path,monkeypatch):
    monkeypatch.delenv('OPENAI_API_KEY',raising=False)
    monkeypatch.setenv('ADMIN_EMAIL','admin@example.com')
    monkeypatch.setenv('ADMIN_PASSWORD','admin-test-password')
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'test.db'),'test-secret-with-at-least-32-characters'))
    def login(email,password):
        return {'Authorization':'Bearer '+c.post('/auth/login',json={'email':email,'password':password}).json()['access_token']}
    for email in ['a@example.com','b@example.com']:
        assert c.post('/auth/register',json={'email':email,'password':'test-password'}).status_code==201
    assert c.post('/auth/register',json={'email':'admin@example.com','password':'other-password'}).status_code==403
    a=login('a@example.com','test-password'); b=login('b@example.com','test-password'); admin=login('admin@example.com','admin-test-password')
    assert c.get('/').status_code==200
    assert c.get('/static/app.js').status_code==200
    t=c.post('/chat',headers=a,json={'question':'astronomy'}).json()['ticket_id']
    assert c.get('/tickets',headers=b).json()==[]
    assert c.get('/tickets',headers=admin).json()[0]['id']==t
    body={'status':'resolved','reply':'Agent response'}
    assert c.patch(f'/tickets/{t}',headers=b,json=body).status_code==403
    assert c.patch(f'/tickets/{t}',headers=admin,json=body).status_code==200
    assert c.get('/tickets',headers=a).json()[0]['reply']=='Agent response'
    assert c.get('/analytics',headers=a).status_code==403
    assert c.get('/analytics',headers=admin).json()['resolved_tickets']==1
    faq={'question':'Where is the showroom?','answer':'On Main Street.'}
    assert c.post('/faqs',headers=a,json=faq).status_code==403
    assert c.post('/faqs',headers=admin,json=faq).status_code==201
    assert c.post('/chat',headers=a,json={'question':'showroom'}).json()['answer']==faq['answer']
