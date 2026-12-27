from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.models.local_session_model import LocalSession


class AuthRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, jti: str, expires_at: int):
        self.db.add(LocalSession(jti=jti, expires_at=expires_at))

    def get(self, jti: str):
        return self.db.get(LocalSession, jti)

    def revoke(self, jti: str):
        self.db.execute(delete(LocalSession).where(LocalSession.jti == jti))

    def purge_expired(self, now: int):
        self.db.execute(delete(LocalSession).where(LocalSession.expires_at <= now))
