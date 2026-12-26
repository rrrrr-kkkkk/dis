from pwdlib import PasswordHash

_hasher = PasswordHash.recommended()
_dummy = _hasher.hash("not-a-real-user-password")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password: str, hashed: str | None) -> bool:
    return _hasher.verify(password, hashed or _dummy) and hashed is not None
