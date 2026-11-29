from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.dates import ensure_utc
from app.models.enums import TransactionType
from app.schemas.common import NonNegativeMoney, PositiveMoney


class TransactionCreate(BaseModel):
    """Payload to record a new income or expense transaction."""

    wallet_id: int = Field(gt=0)
    category_id: int = Field(gt=0)
    type: TransactionType
    amount: PositiveMoney
    note: str | None = Field(default=None, max_length=1000)
    occurred_at: datetime

    @field_validator("note")
    @classmethod
    def clean_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped if stripped else None

    @field_validator("occurred_at")
    @classmethod
    def normalize_occurred_at(cls, value: datetime) -> datetime:
        return ensure_utc(value)


class TransactionUpdate(BaseModel):
    """Payload to partially update an existing transaction."""

    wallet_id: int | None = Field(default=None, gt=0)
    category_id: int | None = Field(default=None, gt=0)
    type: TransactionType | None = None
    amount: PositiveMoney | None = None
    note: str | None = Field(default=None, max_length=1000)
    occurred_at: datetime | None = None

    @field_validator("note")
    @classmethod
    def clean_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped if stripped else None

    @field_validator("occurred_at")
    @classmethod
    def normalize_occurred_at(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        return ensure_utc(value)


class TransactionResponse(BaseModel):
    """Transaction detail response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    wallet_id: int
    wallet_name: str
    category_id: int
    category_name: str
    type: TransactionType
    amount: int
    note: str | None
    occurred_at: datetime
    created_at: datetime
    updated_at: datetime


class TransactionFilterParams(BaseModel):
    """Query filters, sorting, and pagination parameters for transaction listing."""

    date_from: date | None = None
    date_to: date | None = None
    type: TransactionType | None = None
    category_id: int | None = Field(default=None, gt=0)
    wallet_id: int | None = Field(default=None, gt=0)
    search: str | None = Field(default=None, max_length=200)
    min_amount: NonNegativeMoney | None = None
    max_amount: NonNegativeMoney | None = None
    sort_by: Literal["occurred_at", "amount", "created_at"] = "occurred_at"
    sort_order: Literal["asc", "desc"] = "desc"
    page: int = Field(default=1, ge=1)
    page_size: int = Field(default=20, ge=1, le=100)


class PaginatedTransactionsResponse(BaseModel):
    """Paginated list of transactions."""

    items: list[TransactionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
