from collections import deque
from threading import Lock
from time import monotonic, time

from sqlalchemy.orm import Session

from app.config.app_config import AppConfig
from app.errors.custom_exceptions import AppException
from app.modules.auth.auth_constants import SESSION_ATTEMPTS, SESSION_WINDOW_SECONDS
from app.modules.auth.auth_repository import AuthRepository
from app.utils.jwt_utils import create_token


class SessionLimiter:
    """Limit session creation in the local single-process server."""

    def __init__(self, limit: int = SESSION_ATTEMPTS):
        self.attempts: deque[float] = deque()
        self.lock = Lock()
        self.limit = limit

    def check(self):
        now = monotonic()
        with self.lock:
            while self.attempts and now - self.attempts[0] >= SESSION_WINDOW_SECONDS:
                self.attempts.popleft()
            if len(self.attempts) >= self.limit:
                raise AppException(429, "RATE_LIMITED", "Too many requests. Wait one minute and try again.")
            self.attempts.append(now)


class AuthService:
    def __init__(self, db: Session, config: AppConfig):
        self.db = db
        self.config = config
        self.sessions = AuthRepository(db)

    def create_session(self):
        token, jti, expiry = create_token(self.config)
        self.sessions.purge_expired(int(time()))
        self.sessions.create(jti, expiry)
        self.db.commit()
        return {"access_token": token, "expires_in": self.config.jwt_expire_minutes * 60}

    def revoke_session(self, jti: str):
        self.sessions.revoke(jti)
        self.db.commit()
