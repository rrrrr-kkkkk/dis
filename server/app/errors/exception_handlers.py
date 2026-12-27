import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import OperationalError
from starlette.exceptions import HTTPException

from app.errors.custom_exceptions import AppException
from app.errors.error_codes import VALIDATION_ERROR


def _error(request, status, code, message, fields=None, details=None):
    return JSONResponse(status_code=status, content={"code": code, "message": message, "request_id": getattr(request.state, "request_id", "unknown"), "fields": fields or [], **({"details": details} if details else {})})


def register_exception_handlers(app: FastAPI):
    @app.exception_handler(AppException)
    async def app_error(request: Request, exc: AppException):
        return _error(request, exc.status, exc.code, exc.message, details=exc.details)

    @app.exception_handler(RequestValidationError)
    async def validation_error(request: Request, exc: RequestValidationError):
        fields = [{"field": ".".join(str(part) for part in item["loc"] if part != "body"), "message": item["msg"]} for item in exc.errors()]
        return _error(request, 422, VALIDATION_ERROR, "Check the highlighted fields.", fields)

    @app.exception_handler(HTTPException)
    async def http_error(request: Request, exc: HTTPException):
        return _error(request, exc.status_code, "HTTP_ERROR", "The requested operation could not be completed.")

    @app.exception_handler(OperationalError)
    async def database_error(request: Request, exc: OperationalError):
        logging.getLogger("lumi").error("Database operation failed request_id=%s", getattr(request.state, "request_id", "unknown"))
        return _error(request, 503, "DATABASE_ERROR", "The database is unavailable. Verify the database path and run Alembic upgrade head.")

    @app.exception_handler(Exception)
    async def unexpected_error(request: Request, exc: Exception):
        logging.getLogger("lumi").error("Unexpected error request_id=%s type=%s", getattr(request.state, "request_id", "unknown"), type(exc).__name__)
        return _error(request, 500, "INTERNAL_ERROR", "Something went wrong. Try again.")
