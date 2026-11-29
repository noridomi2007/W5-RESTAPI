from enum import StrEnum


class TransactionType(StrEnum):
    """Supported cashflow direction for categories and transactions."""

    INCOME = "income"
    EXPENSE = "expense"
