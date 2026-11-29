from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.exceptions import UnauthorizedError
from app.core.security import decode_token
from app.db.session import get_db
from app.models.user import User
from app.repositories.user_repo import UserRepository

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
    db: Annotated[Session, Depends(get_db)],
) -> User:
    """Authenticate the current user from a Bearer JWT access token."""
    if credentials is None or not credentials.credentials:
        raise UnauthorizedError(detail="Missing authentication credentials", code="UNAUTHORIZED")

    payload = decode_token(credentials.credentials, expected_type="access")
    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError, TypeError) as exc:
        raise UnauthorizedError(detail="Invalid token subject", code="INVALID_TOKEN") from exc

    user = UserRepository.get_by_id(db, user_id)
    if user is None:
        raise UnauthorizedError(detail="User not found", code="USER_NOT_FOUND")
    return user
