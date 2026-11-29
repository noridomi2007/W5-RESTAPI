from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import TransactionType
from app.schemas.common import HEX_COLOR_PATTERN


class CategoryCreate(BaseModel):
    """Payload to create a custom user category."""

    name: str = Field(min_length=1, max_length=100)
    type: TransactionType
    icon: str = Field(default="tag", min_length=1, max_length=64)
    color: str = Field(default="#64748B", min_length=7, max_length=7)

    @field_validator("name", "icon")
    @classmethod
    def validate_non_blank(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field cannot be blank")
        return stripped

    @field_validator("color")
    @classmethod
    def validate_hex_color(cls, value: str) -> str:
        if not HEX_COLOR_PATTERN.fullmatch(value):
            raise ValueError("Color must be a hex code like #RRGGBB")
        return value.upper()


class CategoryUpdate(BaseModel):
    """Payload to update a custom user category."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    type: TransactionType | None = None
    icon: str | None = Field(default=None, min_length=1, max_length=64)
    color: str | None = Field(default=None, min_length=7, max_length=7)

    @field_validator("name", "icon")
    @classmethod
    def validate_non_blank(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Field cannot be blank")
        return stripped

    @field_validator("color")
    @classmethod
    def validate_hex_color(cls, value: str | None) -> str | None:
        if value is None:
            return None
        if not HEX_COLOR_PATTERN.fullmatch(value):
            raise ValueError("Color must be a hex code like #RRGGBB")
        return value.upper()


class CategoryResponse(BaseModel):
    """Category representation including system flag."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int | None
    name: str
    type: TransactionType
    icon: str
    color: str
    is_system: bool
