"""Bounded, thread-safe limits for a single API process.

Do not trust client-supplied forwarding headers. Configure the ASGI proxy's
trusted IP list when deployed behind a reverse proxy. Scale-out deployments
must replace this store with a shared limiter or enforce limits at the gateway.
"""
from collections import OrderedDict
from threading import Lock
from time import monotonic

from fastapi import Request
from starlette.responses import JSONResponse


class WindowLimiter:
    def __init__(self, clock=monotonic, capacity=10000):
        self.clock, self.capacity = clock, capacity
        self.windows = OrderedDict()
        self.lock = Lock()

    def allow(self, key, limit, seconds=60):
        now = self.clock()
        with self.lock:
            while self.windows and next(iter(self.windows.values()))[0] <= now:
                self.windows.popitem(last=False)
            expiry, count = self.windows.get(key, (now + seconds, 0))
            if key not in self.windows and len(self.windows) >= self.capacity:
                return False, 60
            if count >= limit:
                return False, max(1, int(expiry - now) + 1)
            self.windows[key] = (expiry, count + 1)
            return True, 0

    def clear(self):
        with self.lock:
            self.windows.clear()


limiter = WindowLimiter()


async def protect_requests(request: Request, call_next):
    path = request.url.path.rstrip('/')
    group = (
        'auth'
        if path in {
            '/api/v1/auth/login',
            '/api/v1/auth/admin/login',
            '/api/v1/auth/register',
            '/api/v1/auth/google',
            '/api/v1/auth/forgot-password',
            '/api/v1/auth/reset-password',
        }
        else 'requests' if path == '/api/v1/requests' else None
    )
    if request.method == 'POST' and group:
        host = request.client.host if request.client else 'unknown'
        allowed, retry = limiter.allow((host, group), 20 if group == 'auth' else 30)
        if not allowed:
            return JSONResponse({'detail': 'Too many requests. Please try again later.'}, status_code=429, headers={'Retry-After': str(retry)})
    response = await call_next(request)
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['Referrer-Policy'] = 'no-referrer'
    if request.headers.get('authorization'):
        response.headers['Cache-Control'] = 'no-store'
    return response
