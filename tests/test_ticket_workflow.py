from fastapi.testclient import TestClient
from app import create_app

def test_ticket_workflow(tmp_path,monkeypatch):
    monkeypatch.setenv('RUN_MIGRATIONS','1')
    monkeypatch.delenv('ADMIN_EMAIL',raising=False)
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'workflow.db'),'test-secret-with-at-least-32-characters'))
    def signup(slug,email,owner=False):
        data={'workspace':slug,'email':email,'password':'test-password-123'}
        if owner: data['name']=slug
        assert c.post('/businesses' if owner else '/auth/register',json=data).status_code==201
        return {'Authorization':'Bearer '+c.post('/auth/login',json=data).json()['access_token']}
    a=signup('workflow-alpha','owner-a@example.com',True)
    b=signup('workflow-beta','owner-b@example.com',True)
    customer=signup('workflow-alpha','customer-a@example.com')
    t=c.post('/tickets',headers=customer,json={'question':'Order delayed'}).json()
    path='/tickets/'+str(t['id'])
    assert t['priority']=='normal'
    assert c.patch(path+'/priority',headers=b,json={'priority':'urgent'}).status_code==404
    assert c.patch(path+'/priority',headers=customer,json={'priority':'urgent'}).status_code==403
    assert c.patch(path+'/priority',headers=a,json={'priority':'high'}).json()['priority']=='high'
    assert c.patch(path,headers=a,json={'status':'in_progress','reply':'Checking order'}).status_code==200
    assert c.post(path+'/thread',headers=customer,json={'body':'Thanks for checking'}).status_code==201
    assert c.get(path+'/thread',headers=b).status_code==404
    assert [x['body'] for x in c.get(path+'/thread',headers=a).json()]==['Checking order','Thanks for checking']
    assert c.patch(path,headers=a,json={'status':'resolved','reply':'Issue resolved'}).status_code==200
    assert c.post(path+'/thread',headers=customer,json={'body':'Still need help'}).json()['status']=='open'
