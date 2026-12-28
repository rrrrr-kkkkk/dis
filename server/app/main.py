import asyncio
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.openapi.utils import get_openapi
from sqlalchemy.orm import sessionmaker
from starlette.staticfiles import StaticFiles
from swagger_ui_bundle import swagger_ui_path

from app.config.app_config import ROOT_DIR, AppConfig, get_config
from app.config.cors_config import configure_cors
from app.config.data_relocation import MARKER, require_no_pending
from app.config.logging_config import configure_logging
from app.db.database import build_engine
from app.errors.exception_handlers import register_exception_handlers
from app.middleware.logging_middleware import LoggingMiddleware
from app.middleware.request_id_middleware import RequestIdMiddleware
from app.modules.auth.auth_controller import router as auth_router
from app.modules.auth.auth_service import SessionLimiter
from app.modules.connection.connection_controller import router as connection_router
from app.modules.notes.notes_controller import router as notes_router
from app.modules.observability.observability_service import Observer
from app.modules.settings.settings_controller import router as settings_router
from app.modules.settings.settings_service import SettingsService
from app.modules.tasks.tasks_controller import router as tasks_router


def create_app(config: AppConfig | None = None) -> FastAPI:
    config = config or get_config()
    if config.app_env != "test":
        require_no_pending(ROOT_DIR / MARKER)
    for directory in ("logs", "observability", "files"):
        (config.data_path / directory).mkdir(parents=True, exist_ok=True)
    engine = build_engine(config.effective_database_url)
    settings_service = SettingsService(config)
    observer = Observer(config.data_path / "observability")

    @asynccontextmanager
    async def lifespan(_app):
        level = next((item.value for item in settings_service.list() if item.key == "log_level"), "info")
        configure_logging(str(level), file_enabled=config.app_env != "test", directory=config.data_path / "logs")
        run = observer.start("process")

        async def watch_settings():
            while True:
                await asyncio.sleep(2)
                await asyncio.to_thread(settings_service.list)

        watcher = asyncio.create_task(watch_settings())
        status = "ok"
        try:
            yield
        except BaseException:
            status = "error"
            raise
        finally:
            watcher.cancel()
            with suppress(asyncio.CancelledError):
                await watcher
            observer.finish(run, status)
            engine.dispose()

    app = FastAPI(title=config.app_name, version="0.1.0", docs_url=None, redoc_url=None, lifespan=lifespan)
    app.state.config = config
    app.state.engine = engine
    app.state.session_factory = sessionmaker(bind=engine, expire_on_commit=False)
    app.state.session_limiter = SessionLimiter()
    app.state.settings_service = settings_service
    app.state.observer = observer
    app.add_middleware(LoggingMiddleware)
    app.add_middleware(RequestIdMiddleware)
    configure_cors(app, config)
    register_exception_handlers(app)
    for router in (connection_router, auth_router, settings_router, tasks_router, notes_router):
        app.include_router(router)
    app.mount("/docs-assets", StaticFiles(directory=swagger_ui_path), name="docs-assets")

    def openapi():
        if app.openapi_schema is None:
            schema = get_openapi(title=app.title, version=app.version, routes=app.routes)
            for path in schema["paths"].values():
                for operation in path.values():
                    security = operation.get("security", [])
                    if any("SessionJWT" in scheme for scheme in security):
                        operation["security"] = [{"LocalAccessToken": [], "SessionJWT": []}]
            app.openapi_schema = schema
        return app.openapi_schema

    app.openapi = openapi

    @app.get("/docs", include_in_schema=False)
    def docs():
        return get_swagger_ui_html(openapi_url="/openapi.json", title="Lumi API", swagger_js_url="/docs-assets/swagger-ui-bundle.js", swagger_css_url="/docs-assets/swagger-ui.css", swagger_favicon_url="/docs-assets/favicon-32x32.png")

    return app
