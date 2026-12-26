from collections import deque
from threading import Lock
from time import monotonic, time

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config.app_config import AppConfig
from app.errors.custom_exceptions import AppException
from app.errors.error_codes import EMAIL_EXISTS, INVALID_CREDENTIALS
from app.modules.auth.auth_constants import LOGIN_ATTEMPTS, LOGIN_WINDOW_SECONDS
from app.modules.auth.auth_repository import AuthRepository
from app.modules.users.user_repository import UserRepository
from app.schemas.auth_schema import LoginRequest, RegisterRequest
from app.schemas.user_schema import UserResponse
from app.utils.jwt_utils import create_token
from app.utils.password_utils import hash_password, verify_password


class LoginLimiter:
    """Single-process local rate limit. Not intended for multi-worker hosting."""
    def __init__(self, limit: int = LOGIN_ATTEMPTS):
        self.attempts: deque[float] = deque()
        self.lock = Lock()
        self.limit = limit

    def check(self):
        now = monotonic()
        with self.lock:
            while self.attempts and now - self.attempts[0] >= LOGIN_WINDOW_SECONDS:
                self.attempts.popleft()
            if len(self.attempts) >= self.limit:
                raise AppException(429, "RATE_LIMITED", "Too many requests. Wait one minute and try again.")
            self.attempts.append(now)


class AuthService:
    def __init__(self, db: Session, config: AppConfig):
        self.db = db
        self.config = config
        self.users = UserRepository(db)
        self.sessions = AuthRepository(db)

    def email_available(self, email: str) -> bool:
        return self.users.find_by_email(email) is None

    def register(self, data: RegisterRequest):
        if self.users.find_by_email(data.email):
            raise AppException(409, EMAIL_EXISTS, "An account with this email already exists.")
        try:
            user = self.users.create(data.name, data.email, hash_password(data.password))
            result = UserResponse.model_validate(user)
            self.db.commit()
            return result
        except IntegrityError as exc:
            self.db.rollback()
            raise AppException(409, EMAIL_EXISTS, "An account with this email already exists.") from exc

    def login(self, data: LoginRequest):
        user = self.users.find_by_email(data.email)
        if not verify_password(data.password, user.password_hash if user else None) or user is None:
            raise AppException(401, INVALID_CREDENTIALS, "Email or password is incorrect.")
        token, jti, expiry = create_token(user.id, self.config)
        self.sessions.purge_expired(int(time()))
        self.sessions.create(jti, user.id, expiry)
        result = {"access_token": token, "expires_in": self.config.jwt_expire_minutes * 60, "user": UserResponse.model_validate(user)}
        self.db.commit()
        return result

    def logout(self, jti: str):
        self.sessions.revoke(jti)
        self.db.commit()
