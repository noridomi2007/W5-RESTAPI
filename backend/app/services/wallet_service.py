from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.exceptions import ConflictError, NotFoundError
from app.repositories.wallet_repo import WalletRepository
from app.schemas.wallet import WalletCreate, WalletResponse, WalletUpdate


class WalletService:
    """Business logic for managing user wallets and dynamic balances."""

    @staticmethod
    def list_wallets(db: Session, user_id: int) -> list[WalletResponse]:
        rows = WalletRepository.list_with_balance(db, user_id)
        return [
            WalletResponse(
                id=wallet.id,
                name=wallet.name,
                initial_balance=wallet.initial_balance,
                balance=balance,
                created_at=wallet.created_at,
            )
            for wallet, balance in rows
        ]

    @staticmethod
    def get_wallet(db: Session, user_id: int, wallet_id: int) -> WalletResponse:
        row = WalletRepository.get_with_balance(db, user_id, wallet_id)
        if row is None:
            raise NotFoundError(detail="Wallet not found", code="WALLET_NOT_FOUND")
        wallet, balance = row
        return WalletResponse(
            id=wallet.id,
            name=wallet.name,
            initial_balance=wallet.initial_balance,
            balance=balance,
            created_at=wallet.created_at,
        )

    @staticmethod
    def create_wallet(db: Session, user_id: int, payload: WalletCreate) -> WalletResponse:
        existing = WalletRepository.get_by_name(db, user_id, payload.name)
        if existing is not None:
            raise ConflictError(
                detail="A wallet with this name already exists",
                code="WALLET_ALREADY_EXISTS",
            )
        try:
            wallet = WalletRepository.create(
                db,
                user_id=user_id,
                name=payload.name,
                initial_balance=payload.initial_balance,
            )
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                detail="A wallet with this name already exists",
                code="WALLET_ALREADY_EXISTS",
            ) from exc

        return WalletResponse(
            id=wallet.id,
            name=wallet.name,
            initial_balance=wallet.initial_balance,
            balance=wallet.initial_balance,
            created_at=wallet.created_at,
        )

    @staticmethod
    def update_wallet(
        db: Session, user_id: int, wallet_id: int, payload: WalletUpdate
    ) -> WalletResponse:
        wallet = WalletRepository.get_by_id(db, user_id, wallet_id)
        if wallet is None:
            raise NotFoundError(detail="Wallet not found", code="WALLET_NOT_FOUND")

        if payload.name is not None and payload.name != wallet.name:
            duplicate = WalletRepository.get_by_name(db, user_id, payload.name)
            if duplicate is not None and duplicate.id != wallet.id:
                raise ConflictError(
                    detail="A wallet with this name already exists",
                    code="WALLET_ALREADY_EXISTS",
                )
            wallet.name = payload.name

        if payload.initial_balance is not None:
            wallet.initial_balance = payload.initial_balance

        try:
            WalletRepository.save(db, wallet)
        except IntegrityError as exc:
            db.rollback()
            raise ConflictError(
                detail="A wallet with this name already exists",
                code="WALLET_ALREADY_EXISTS",
            ) from exc

        return WalletService.get_wallet(db, user_id, wallet.id)

    @staticmethod
    def delete_wallet(db: Session, user_id: int, wallet_id: int) -> None:
        wallet = WalletRepository.get_by_id(db, user_id, wallet_id)
        if wallet is None:
            raise NotFoundError(detail="Wallet not found", code="WALLET_NOT_FOUND")

        if WalletRepository.has_transactions(db, user_id, wallet_id):
            raise ConflictError(
                detail="Cannot delete wallet that has existing transactions",
                code="WALLET_HAS_TRANSACTIONS",
            )
        WalletRepository.delete(db, wallet)
