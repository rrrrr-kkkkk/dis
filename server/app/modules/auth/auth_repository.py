from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models.auth_session_model import AuthSession


class AuthRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, jti: str, user_id: int, expires_at: int):
        self.db.add(AuthSession(jti=jti, user_id=user_id, expires_at=expires_at))

    def get(self, jti: str):
        return self.db.get(AuthSession, jti)

    def revoke(self, jti: str):
        self.db.execute(delete(AuthSession).where(AuthSession.jti == jti))

    def purge_expired(self, now: int):
        self.db.execute(delete(AuthSession).where(AuthSession.expires_at <= now))
