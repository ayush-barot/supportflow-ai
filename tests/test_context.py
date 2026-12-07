import json
import httpx
from fastapi.testclient import TestClient
from app import create_app

def test_context_is_account_scoped(tmp_path,monkeypatch):
    monkeypatch.delenv('OPENAI_API_KEY',raising=False)
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'context.db'),'test-secret-with-at-least-32-characters'))
    def account(email):
        body={'email':email,'password':'test-password-123'}
        assert c.post('/auth/register',json=body).status_code==201
        return {'Authorization':'Bearer '+c.post('/auth/login',json=body).json()['access_token']}
    a=account('context-a@example.com')
    b=account('context-b@example.com')
    c.post('/chat',headers=a,json={'question':'refund policy alpha-marker'})
    c.post('/chat',headers=b,json={'question':'refund policy beta-marker'})
    monkeypatch.setenv('OPENAI_API_KEY','test-mock-key')
    seen=[]
    class Fake:
        def __enter__(self): return self
        def __exit__(self,*args): pass
        def raise_for_status(self): pass
        def iter_lines(self):
            yield 'data: '+json.dumps({'choices':[{'delta':{'content':'Mock answer'}}]})
            yield 'data: [DONE]'
    def stream(*args,**kwargs):
        seen.extend(kwargs['json']['messages'])
        return Fake()
    monkeypatch.setattr(httpx,'stream',stream)
    r=c.post('/chat/stream',headers=a,json={'question':'refund policy again'})
    assert r.status_code==200
    payload=json.loads(seen[-1]['content'])
    assert payload['question']=='refund policy again'
    assert 'alpha-marker' in str(payload['previous_turns'])
    assert 'beta-marker' not in str(payload)
