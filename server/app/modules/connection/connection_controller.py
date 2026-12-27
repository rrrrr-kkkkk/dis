from fastapi import APIRouter, Depends, Request

from app.config.security_config import require_local_token
from app.schemas.connection_schema import ConnectionResponse

router = APIRouter(prefix="/api", tags=["Connection"])


def connection_info(request: Request) -> ConnectionResponse:
    config = request.app.state.config
    timeout = next(item.value for item in request.app.state.settings_service.list() if item.key == "request_timeout_seconds")
    return ConnectionResponse(status="connected", llm_key_configured=config.llm_key_configured, llm_configured=config.llm_configured, request_timeout_seconds=int(timeout))


@router.get("/connection", response_model=ConnectionResponse, dependencies=[Depends(require_local_token)])
def connection(request: Request):
    return connection_info(request)
