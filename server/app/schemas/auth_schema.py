from typing import Literal

from app.schemas.connection_schema import ConnectionResponse


class SessionResponse(ConnectionResponse):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
