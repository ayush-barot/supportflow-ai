from fastapi.testclient import TestClient
from app import create_app
from security import SecurityMiddleware

def test_security_headers_and_login_limit(tmp_path):
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'secure.db'),'test-secret-with-at-least-32-characters'))
    r=c.get('/health')
    assert r.headers['x-content-type-options']=='nosniff'
    assert r.headers['x-frame-options']=='DENY'
    assert r.headers['cache-control']=='no-store'
    body={'email':'unknown@example.com','password':'wrong-password'}
    for _ in range(10):
        assert c.post('/auth/login',json=body).status_code==401
    r=c.post('/auth/login',json=body)
    assert r.status_code==429
    assert r.headers['retry-after']=='60'
    assert r.headers['cache-control']=='no-store'
    assert c.get('/health').status_code==200

def test_limiter_expiry(monkeypatch):
    import security
    clock=[100.]
    monkeypatch.setattr(security.time,'monotonic',lambda:clock[0])
    limiter=SecurityMiddleware(None)
    assert limiter.allow(('ip','login'),1)
    assert not limiter.allow(('ip','login'),1)
    assert limiter.allow(('other','login'),1)
    clock[0]+=61
    assert limiter.allow(('ip','login'),1)
