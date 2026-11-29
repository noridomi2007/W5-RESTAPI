import math

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError, ValidationAppError
from app.models.enums import TransactionType
from app.models.transaction import Transaction
from app.repositories.category_repo import CategoryRepository
from app.repositories.transaction_repo import TransactionRepository
from app.repositories.wallet_repo import WalletRepository
from app.schemas.transaction import (
    PaginatedTransactionsResponse,
    TransactionCreate,
    TransactionFilterParams,
    TransactionResponse,
    TransactionUpdate,
)


def _to_response(tx: Transaction) -> TransactionResponse:
    return TransactionResponse(
        id=tx.id,
        wallet_id=tx.wallet_id,
        wallet_name=tx.wallet.name,
        category_id=tx.category_id,
        category_name=tx.category.name,
        type=tx.type,
        amount=tx.amount,
        note=tx.note,
        occurred_at=tx.occurred_at,
        created_at=tx.created_at,
        updated_at=tx.updated_at,
    )


class TransactionService:
    """Business logic for creating, updating, querying, and deleting transactions."""

    @staticmethod
    def validate_filter_ranges(filters: TransactionFilterParams) -> None:
        if (
            filters.date_from is not None
            and filters.date_to is not None
            and filters.date_from > filters.date_to
        ):
            raise ValidationAppError(
                detail="date_from cannot be after date_to",
                code="INVALID_DATE_RANGE",
            )
        if (
            filters.min_amount is not None
            and filters.max_amount is not None
            and filters.min_amount > filters.max_amount
        ):
            raise ValidationAppError(
                detail="min_amount cannot exceed max_amount",
                code="INVALID_AMOUNT_RANGE",
            )

    @staticmethod
    def _validate_wallet_and_category(
        db: Session,
        *,
        user_id: int,
        wallet_id: int,
        category_id: int,
        tx_type: TransactionType,
    ) -> None:
        wallet = WalletRepository.get_by_id(db, user_id, wallet_id)
        if wallet is None:
            raise NotFoundError(detail="Wallet not found", code="WALLET_NOT_FOUND")

        category = CategoryRepository.get_accessible(db, user_id, category_id)
        if category is None:
            raise NotFoundError(detail="Category not found", code="CATEGORY_NOT_FOUND")

        if category.type != tx_type:
            raise ValidationAppError(
                detail=(
                    f"Category '{category.name}' has type '{category.type.value}', "
                    f"which does not match transaction type '{tx_type.value}'"
                ),
                code="CATEGORY_TYPE_MISMATCH",
            )

    @staticmethod
    def list_transactions(
        db: Session, user_id: int, filters: TransactionFilterParams
    ) -> PaginatedTransactionsResponse:
        TransactionService.validate_filter_ranges(filters)
        items, total = TransactionRepository.list_filtered(db, user_id, filters)
        total_pages = math.ceil(total / filters.page_size) if total > 0 else 0
        return PaginatedTransactionsResponse(
            items=[_to_response(tx) for tx in items],
            total=total,
            page=filters.page,
            page_size=filters.page_size,
            total_pages=total_pages,
        )

    @staticmethod
    def get_transaction(db: Session, user_id: int, transaction_id: int) -> TransactionResponse:
        tx = TransactionRepository.get_by_id(db, user_id, transaction_id)
        if tx is None:
            raise NotFoundError(detail="Transaction not found", code="TRANSACTION_NOT_FOUND")
        return _to_response(tx)

    @staticmethod
    def create_transaction(
        db: Session, user_id: int, payload: TransactionCreate
    ) -> TransactionResponse:
        TransactionService._validate_wallet_and_category(
            db,
            user_id=user_id,
            wallet_id=payload.wallet_id,
            category_id=payload.category_id,
            tx_type=payload.type,
        )
        tx = TransactionRepository.create(
            db,
            user_id=user_id,
            wallet_id=payload.wallet_id,
            category_id=payload.category_id,
            tx_type=payload.type,
            amount=payload.amount,
            note=payload.note,
            occurred_at=payload.occurred_at,
        )
        return _to_response(tx)

    @staticmethod
    def update_transaction(
        db: Session, user_id: int, transaction_id: int, payload: TransactionUpdate
    ) -> TransactionResponse:
        tx = TransactionRepository.get_by_id(db, user_id, transaction_id)
        if tx is None:
            raise NotFoundError(detail="Transaction not found", code="TRANSACTION_NOT_FOUND")

        target_wallet_id = payload.wallet_id if payload.wallet_id is not None else tx.wallet_id
        target_category_id = (
            payload.category_id if payload.category_id is not None else tx.category_id
        )
        target_type = payload.type if payload.type is not None else tx.type

        TransactionService._validate_wallet_and_category(
            db,
            user_id=user_id,
            wallet_id=target_wallet_id,
            category_id=target_category_id,
            tx_type=target_type,
        )

        tx.wallet_id = target_wallet_id
        tx.category_id = target_category_id
        tx.type = target_type
        if payload.amount is not None:
            tx.amount = payload.amount
        if "note" in payload.model_fields_set:
            tx.note = payload.note
        if payload.occurred_at is not None:
            tx.occurred_at = payload.occurred_at

        saved = TransactionRepository.save(db, tx)
        return _to_response(saved)

    @staticmethod
    def delete_transaction(db: Session, user_id: int, transaction_id: int) -> None:
        tx = TransactionRepository.get_by_id(db, user_id, transaction_id)
        if tx is None:
            raise NotFoundError(detail="Transaction not found", code="TRANSACTION_NOT_FOUND")
        TransactionRepository.delete(db, tx)
