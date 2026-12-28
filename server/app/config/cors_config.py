from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config.app_config import AppConfig


def configure_cors(app: FastAPI, config: AppConfig) -> None:
    app.add_middleware(
        CORSMiddleware, allow_origins=config.cors_origins, allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "X-API-Token", "Authorization"],
        expose_headers=["X-Request-ID", "X-Run-ID"],
    )
