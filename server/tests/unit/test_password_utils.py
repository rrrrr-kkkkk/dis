from app.utils.password_utils import hash_password, verify_password


def test_password_hash_and_verification():
    password = "long test password"
    hashed = hash_password(password)
    assert hashed != password
    assert verify_password(password, hashed)
    assert not verify_password("wrong", hashed)
    assert not verify_password(password, None)
