from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    verify_password,
)
from app.models.user import User
from app.repositories.user_repo import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UpdateProfileRequest


class AuthService:
    """Authentication and token lifecycle business logic."""

    @staticmethod
    def register(db: Session, payload: RegisterRequest) -> User:
        existing = UserRepository.get_by_email(db, payload.email)
        if existing is not None:
            raise ConflictError(
                detail="An account with this email already exists",
                code="EMAIL_ALREADY_EXISTS",
            )

        hashed_pw = hash_password(payload.password)
        try:
            return UserRepository.create(
                db,
                email=payload.email,
                hashed_password=hashed_pw,
                full_name=payload.full_name,
                currency=payload.currency,
            )
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                detail="An account with this email already exists",
                code="EMAIL_ALREADY_EXISTS",
            ) from exc

    @staticmethod
    def login(db: Session, payload: LoginRequest) -> TokenResponse:
        user = UserRepository.get_by_email(db, payload.email)
        if user is None or not verify_password(payload.password, user.hashed_password):
            raise UnauthorizedError(
                detail="Invalid email or password",
                code="INVALID_CREDENTIALS",
            )

        return TokenResponse(
            access_token=create_access_token(user.id),
            refresh_token=create_refresh_token(user.id),
        )

    @staticmethod
    def refresh_tokens(db: Session, refresh_token: str) -> TokenResponse:
        payload = decode_token(refresh_token, expected_type="refresh")
        try:
            user_id = int(payload["sub"])
        except (KeyError, ValueError, TypeError) as exc:
            raise UnauthorizedError(detail="Invalid token subject", code="INVALID_TOKEN") from exc

        user = UserRepository.get_by_id(db, user_id)
        if user is None:
            raise UnauthorizedError(detail="User not found", code="USER_NOT_FOUND")

        return TokenResponse(
            access_token=create_access_token(user.id),
            refresh_token=create_refresh_token(user.id),
        )

    @staticmethod
    def update_profile(db: Session, user: User, payload: UpdateProfileRequest) -> User:
        if payload.full_name is not None:
            user.full_name = payload.full_name
        if payload.currency is not None:
            user.currency = payload.currency
        return UserRepository.save(db, user)
