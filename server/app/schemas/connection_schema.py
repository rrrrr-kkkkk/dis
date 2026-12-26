from pydantic import BaseModel


class ConnectionResponse(BaseModel):
    status: str
    llm_key_configured: bool
    llm_configured: bool
    request_timeout_seconds: int
    today_cost_usd: str = "0.00"
