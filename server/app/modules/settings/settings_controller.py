from fastapi import APIRouter, Depends, Request

from app.modules.auth.auth_dependencies import require_session
from app.schemas.settings_schema import FolderSelectionResponse, SettingsUpdate, SettingValue

router = APIRouter(prefix="/api/settings", tags=["Settings"], dependencies=[Depends(require_session)])


@router.get("", response_model=list[SettingValue])
def get_settings(request: Request):
    return request.app.state.settings_service.list()


@router.patch("", response_model=list[SettingValue])
def update_settings(data: SettingsUpdate, request: Request):
    return request.app.state.settings_service.update(data)


@router.post("/folder", response_model=FolderSelectionResponse)
def choose_folder(request: Request):
    return FolderSelectionResponse(path=request.app.state.settings_service.choose_data_folder())
