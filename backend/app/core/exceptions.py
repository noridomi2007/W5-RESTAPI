from typing import Any


class AppError(Exception):
    """Base application exception rendered with consistent error envelope."""

    def __init__(
        self,
        detail: Any,
        code: str,
        status_code: int = 400,
        headers: dict[str, str] | None = None,
    ) -> None:
        super().__init__(str(detail))
        self.detail = detail
        self.code = code
        self.status_code = status_code
        self.headers = headers


class UnauthorizedError(AppError):
    """401 Unauthorized error."""

    def __init__(self, detail: str = "Authentication required", code: str = "UNAUTHORIZED") -> None:
        super().__init__(
            detail=detail,
            code=code,
            status_code=401,
            headers={"WWW-Authenticate": "Bearer"},
        )


class ForbiddenError(AppError):
    """403 Forbidden error."""

    def __init__(self, detail: str = "Action not permitted", code: str = "FORBIDDEN") -> None:
        super().__init__(detail=detail, code=code, status_code=403)


class NotFoundError(AppError):
    """404 Not Found error."""

    def __init__(self, detail: str = "Resource not found", code: str = "NOT_FOUND") -> None:
        super().__init__(detail=detail, code=code, status_code=404)


class ConflictError(AppError):
    """409 Conflict error."""

    def __init__(self, detail: str = "Resource conflict", code: str = "CONFLICT") -> None:
        super().__init__(detail=detail, code=code, status_code=409)


class ValidationAppError(AppError):
    """422 Unprocessable Entity domain validation error."""

    def __init__(self, detail: str = "Validation error", code: str = "VALIDATION_ERROR") -> None:
        super().__init__(detail=detail, code=code, status_code=422)
