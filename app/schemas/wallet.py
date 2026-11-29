from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.common import NonNegativeMoney


class WalletCreate(BaseModel):
    """Payload to create a new wallet."""

    name: str = Field(min_length=1, max_length=100)
    initial_balance: NonNegativeMoney = 0

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Wallet name cannot be blank")
        return stripped


class WalletUpdate(BaseModel):
    """Payload to partially update a wallet."""

    name: str | None = Field(default=None, min_length=1, max_length=100)
    initial_balance: NonNegativeMoney | None = None

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if not stripped:
            raise ValueError("Wallet name cannot be blank")
        return stripped


class WalletResponse(BaseModel):
    """Wallet details including dynamically computed balance."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    initial_balance: int
    balance: int
    created_at: datetime
