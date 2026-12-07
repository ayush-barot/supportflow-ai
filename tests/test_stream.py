import json
import httpx
from fastapi.testclient import TestClient
from app import create_app

def client(tmp_path,monkeypatch):
    monkeypatch.delenv('OPENAI_API_KEY',raising=False)
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'stream.db'),'test-secret-with-at-least-32-characters'))
    body={'email':'stream@example.com','password':'test-password-123'}
    assert c.post('/auth/register',json=body).status_code==201
    token=c.post('/auth/login',json=body).json()['access_token']
    return c,{'Authorization':'Bearer '+token}

def events(response):
    assert response.status_code==200
    assert response.headers['content-type'].startswith('text/event-stream')
    return [json.loads(line[6:]) for line in response.text.splitlines() if line.startswith('data: ')]

def test_faq_stream(tmp_path,monkeypatch):
    c,h=client(tmp_path,monkeypatch)
    assert c.post('/chat/stream',json={'question':'refund'}).status_code in (401,403)
    assert c.post('/chat/stream',headers=h,json={'question':'  '}).status_code==422
    e=events(c.post('/chat/stream',headers=h,json={'question':'refund policy'}))
    assert [x['type'] for x in e]==['start','delta','done']
    assert e[-1]['mode']=='faq'
    assert c.get('/history',headers=h).json()[0]['answer']==e[-1]['answer']
    e=events(c.post('/chat/stream',headers=h,json={'question':'astronomy'}))
    assert e[-1]['mode']=='unresolved'
    assert c.get('/tickets',headers=h).json()[0]['id']==e[-1]['ticket_id']

def test_provider_stream(tmp_path,monkeypatch):
    c,h=client(tmp_path,monkeypatch)
    monkeypatch.setenv('OPENAI_API_KEY','mock-key')
    class Fake:
        def __enter__(self): return self
        def __exit__(self,*args): pass
        def raise_for_status(self): pass
        def iter_lines(self):
            yield 'data: '+json.dumps({'choices':[{'delta':{'content':'Hello '}}]})
            yield 'data: '+json.dumps({'choices':[{'delta':{'content':'world'}}]})
            yield 'data: [DONE]'
    monkeypatch.setattr(httpx,'stream',lambda *a,**k:Fake())
    e=events(c.post('/chat/stream',headers=h,json={'question':'refund policy'}))
    assert [x['text'] for x in e if x['type']=='delta']==['Hello ','world']
    assert e[-1]['answer']=='Hello world' and e[-1]['mode']=='ai'

def test_interrupted_provider_fallback(tmp_path,monkeypatch):
    c,h=client(tmp_path,monkeypatch)
    monkeypatch.setenv('OPENAI_API_KEY','mock-key')
    class Broken:
        def __enter__(self): return self
        def __exit__(self,*args): pass
        def raise_for_status(self): pass
        def iter_lines(self):
            yield 'data: '+json.dumps({'choices':[{'delta':{'content':'Partial'}}]})
            raise httpx.ReadError('interrupted')
    monkeypatch.setattr(httpx,'stream',lambda *a,**k:Broken())
    e=events(c.post('/chat/stream',headers=h,json={'question':'refund policy'}))
    assert any(x['type']=='reset' for x in e)
    assert e[-1]['mode']=='faq_fallback'
    assert 'Partial' not in e[-1]['answer']
    assert len(c.get('/history',headers=h).json())==1
