import logging
from time import perf_counter

from starlette.middleware.base import BaseHTTPMiddleware


class LoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        start = perf_counter()
        response = await call_next(request)
        route = request.scope.get("route")
        logging.getLogger("lumi").info("request_id=%s method=%s route=%s status=%s duration_ms=%.1f", getattr(request.state, "request_id", "unknown"), request.method, getattr(route, "path", "unmatched"), response.status_code, (perf_counter() - start) * 1000)
        return response
