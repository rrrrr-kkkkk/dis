from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.openapi.docs import get_swagger_ui_html
from sqlalchemy.orm import sessionmaker
from starlette.staticfiles import StaticFiles
from swagger_ui_bundle import swagger_ui_path

from app.config.app_config import AppConfig, get_config
from app.config.cors_config import configure_cors
from app.config.logging_config import configure_logging
from app.db.database import build_engine
from app.errors.exception_handlers import register_exception_handlers
from app.middleware.logging_middleware import LoggingMiddleware
from app.middleware.request_id_middleware import RequestIdMiddleware
from app.modules.auth.auth_controller import router as auth_router
from app.modules.auth.auth_service import SessionLimiter
from app.modules.connection.connection_controller import router as connection_router
from app.modules.notes.notes_controller import router as notes_router
from app.modules.settings.settings_controller import router as settings_router
from app.modules.settings.settings_service import SettingsService
from app.modules.tasks.tasks_controller import router as tasks_router


def create_app(config: AppConfig | None = None) -> FastAPI:
    config = config or get_config()
    engine = build_engine(config.database_url)
    settings_service = SettingsService(config)

    @asynccontextmanager
    async def lifespan(_app):
        level = next((item.value for item in settings_service.list() if item.key == "log_level"), "info")
        configure_logging(str(level), file_enabled=config.app_env != "test")
        yield
        engine.dispose()

    app = FastAPI(title=config.app_name, version="0.1.0", docs_url=None, redoc_url=None, lifespan=lifespan)
    app.state.config = config
    app.state.engine = engine
    app.state.session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    app.state.session_limiter = SessionLimiter()
    app.state.settings_service = settings_service
    app.add_middleware(LoggingMiddleware)
    app.add_middleware(RequestIdMiddleware)
    configure_cors(app, config)
    register_exception_handlers(app)
    for router in (connection_router, auth_router, settings_router, tasks_router, notes_router):
        app.include_router(router)
    app.mount("/docs-assets", StaticFiles(directory=swagger_ui_path), name="docs-assets")

    @app.get("/docs", include_in_schema=False)
    def docs():
        return get_swagger_ui_html(openapi_url="/openapi.json", title="Lumi API", swagger_js_url="/docs-assets/swagger-ui-bundle.js", swagger_css_url="/docs-assets/swagger-ui.css", swagger_favicon_url="/docs-assets/favicon-32x32.png")

    return app
