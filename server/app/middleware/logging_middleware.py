import logging
from time import perf_counter

from anyio import to_thread
from starlette.middleware.base import BaseHTTPMiddleware


class LoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request, call_next):
        start = perf_counter()
        observer = request.app.state.observer
        run = observer.start("request")
        code = 500
        try:
            response = await call_next(request)
            code = response.status_code
            response.headers["X-Run-ID"] = run["run_id"]
            return response
        finally:
            route = request.scope.get("route")
            request_id = getattr(request.state, "request_id", "unknown")
            logging.getLogger("lumi").info("request_id=%s run_id=%s method=%s route=%s status=%s duration_ms=%.1f", request_id, run["run_id"], request.method, getattr(route, "path", "unmatched"), code, (perf_counter() - start) * 1000)
            await to_thread.run_sync(lambda: observer.finish(run, "ok" if code < 400 else "error", request_id=request_id, status_code=code))
