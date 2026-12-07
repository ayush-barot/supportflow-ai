"""Bounded, process-local request throttling and response security headers."""
import time
from collections import OrderedDict
from threading import Lock
from starlette.responses import JSONResponse

class SecurityMiddleware:
    def __init__(self, app, production=False):
        self.app=app
        self.production=production
        self.buckets=OrderedDict()
        self.lock=Lock()

    def allow(self, key, limit, window=60):
        now=time.monotonic()
        with self.lock:
            # Fixed windows, bounded memory. Do not evict live buckets to admit new clients.
            while self.buckets:
                first=next(iter(self.buckets))
                if self.buckets[first][0]>now: break
                self.buckets.popitem(last=False)
            expires,count=self.buckets.get(key,(now+window,0))
            if key not in self.buckets and len(self.buckets)>=10000:
                return False
            if count>=limit: return False
            self.buckets[key]=(expires,count+1)
            return True

    async def __call__(self, scope, receive, send):
        if scope['type']!='http':
            return await self.app(scope,receive,send)
        path=scope['path']
        method=scope['method']
        client=scope.get('client')
        ip=client[0] if client else 'unknown'
        group=None
        if method=='POST':
            if path.rstrip('/')=='/auth/login': group=('login',10)
            elif path.rstrip('/') in ('/auth/register','/businesses'): group=('register',5)
            elif path.rstrip('/') in ('/chat','/chat/stream'): group=('chat',20)
            elif path.startswith('/widget/') and path.endswith('/ask'): group=('public-widget',15)
            elif path.rstrip('/')=='/tickets' or (path.startswith('/tickets/') and path.endswith('/thread')): group=('tickets',20)
        async def secure_send(message):
            if message['type']=='http.response.start':
                headers=list(message.get('headers',[]))
                headers.extend([(b'x-content-type-options',b'nosniff'),(b'referrer-policy',b'no-referrer'),(b'permissions-policy',b'camera=(), microphone=(), geolocation=()')])
                if not (method=='GET' and path.startswith('/widget/') and path.count('/')==2):
                    headers.append((b'x-frame-options',b'DENY'))
                if not path.startswith('/static/') and path not in ('/manifest.webmanifest','/sw.js'):
                    headers=[(k,v) for k,v in headers if k.lower()!=b'cache-control']
                    headers.append((b'cache-control',b'no-store'))
                if self.production and scope.get('scheme')=='https':
                    headers.append((b'strict-transport-security',b'max-age=31536000'))
                message={**message,'headers':headers}
            await send(message)
        if group and not self.allow((ip,group[0]),group[1]):
            return await JSONResponse({'detail':'Too many requests. Try again in a minute.'},status_code=429,headers={'Retry-After':'60'})(scope,receive,secure_send)
        await self.app(scope,receive,secure_send)
