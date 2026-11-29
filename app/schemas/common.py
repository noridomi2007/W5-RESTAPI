import re
from typing import Annotated, Any

from pydantic import AfterValidator, BaseModel, BeforeValidator, Field

MONTH_PATTERN = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")
HEX_COLOR_PATTERN = re.compile(r"^#[0-9A-Fa-f]{6}$")


def _validate_strict_int(value: Any) -> int:
    """Reject floats and booleans for monetary fields; accept strict ints or digit strings."""
    if isinstance(value, bool):
        raise ValueError("Monetary amount cannot be a boolean")
    if isinstance(value, float):
        raise ValueError("Monetary amount must be an integer, not float")
    if isinstance(value, int):
        return value
    if isinstance(value, str) and re.fullmatch(r"-?\d+", value.strip()):
        return int(value.strip())
    raise ValueError("Monetary amount must be a valid integer")


def _validate_month(value: str) -> str:
    if not MONTH_PATTERN.fullmatch(value):
        raise ValueError("Month must be in YYYY-MM format (01-12)")
    return value


StrictMoneyInt = Annotated[int, BeforeValidator(_validate_strict_int)]
PositiveMoney = Annotated[
    StrictMoneyInt, Field(gt=0, description="Positive integer amount in minor/VND units")
]
NonNegativeMoney = Annotated[
    StrictMoneyInt, Field(ge=0, description="Non-negative integer amount in minor/VND units")
]
MonthStr = Annotated[str, AfterValidator(_validate_month)]


class ErrorResponse(BaseModel):
    """Standard API error envelope."""

    detail: Any
    code: str


class HealthResponse(BaseModel):
    """Health check response."""

    status: str
