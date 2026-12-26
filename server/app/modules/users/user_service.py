from app.errors.custom_exceptions import AppException
from app.modules.users.user_repository import UserRepository


class UserService:
    def __init__(self, repository: UserRepository):
        self.repository = repository

    def get_user(self, user_id: int):
        user = self.repository.find_by_id(user_id)
        if user is None:
            raise AppException(401, "SESSION_EXPIRED", "Your account is no longer available. Sign in again.")
        return user
