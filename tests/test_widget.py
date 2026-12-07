from fastapi.testclient import TestClient
from app import create_app

def test_public_widget_isolation(tmp_path,monkeypatch):
    monkeypatch.setenv('RUN_MIGRATIONS','1')
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'widget.db'),'test-secret-with-at-least-32-characters'))
    def owner(slug):
        data={'workspace':slug,'name':slug,'email':slug+'@example.com','password':'test-password-123'}
        assert c.post('/businesses',json=data).status_code==201
        token=c.post('/auth/login',json=data).json()['access_token']
        return {'Authorization':'Bearer '+token}
    a=owner('widget-alpha'); b=owner('widget-beta')
    def faq(headers,question,answer,public=False):
        return c.post('/faqs',headers=headers,json={'question':question,'answer':answer,'is_public':public}).json()['id']
    private=faq(a,'zephyr','private answer')
    public=faq(a,'refund','public answer',True)
    faq(b,'refund','other business answer',True)
    def ask(slug,q):
        return c.post('/widget/'+slug+'/ask',json={'question':q}).json()
    assert ask('widget-alpha','zephyr')['mode']=='unresolved'
    assert ask('widget-alpha','refund')['answer']=='public answer'
    assert ask('widget-beta','refund')['answer']=='other business answer'
    assert c.patch(f'/faqs/{private}/visibility',headers=b,json={'is_public':True}).status_code==404
    assert c.patch(f'/faqs/{public}/visibility',headers=a,json={'is_public':False}).status_code==200
    assert ask('widget-alpha','refund')['mode']=='unresolved'
    page=c.get('/widget/widget-alpha')
    assert page.status_code==200 and 'x-frame-options' not in page.headers
    assert c.get('/').headers['x-frame-options']=='DENY'
    assert c.get('/static/widget.js').status_code==200
    assert c.get('/widget/nonexistent').status_code==404
