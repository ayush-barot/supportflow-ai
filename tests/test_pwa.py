from fastapi.testclient import TestClient
from app import create_app

def test_pwa_assets(tmp_path):
    c=TestClient(create_app('sqlite:///'+str(tmp_path/'pwa.db'),'test-secret-with-at-least-32-characters'))
    assert 'rel="manifest"' in c.get('/').text
    manifest=c.get('/manifest.webmanifest')
    assert manifest.status_code==200
    assert manifest.json()['display']=='standalone'
    assert manifest.json()['scope']=='/'
    assert c.get('/static/icon.svg').status_code==200
    worker=c.get('/sw.js')
    assert worker.status_code==200
    assert worker.headers['service-worker-allowed']=='/'
    assert worker.headers['cache-control']=='no-cache'
    assert c.get('/static/offline.html').status_code==200
