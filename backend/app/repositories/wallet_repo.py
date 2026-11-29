from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app.models.enums import TransactionType
from app.models.transaction import Transaction
from app.models.wallet import Wallet


class WalletRepository:
    """Data access layer for Wallet entities scoped by user_id."""

    @staticmethod
    def _net_delta_expr():
        return func.coalesce(
            func.sum(
                case(
                    (Transaction.type == TransactionType.INCOME, Transaction.amount),
                    (Transaction.type == TransactionType.EXPENSE, -Transaction.amount),
                    else_=0,
                )
            ),
            0,
        )

    @staticmethod
    def get_by_id(db: Session, user_id: int, wallet_id: int) -> Wallet | None:
        stmt = select(Wallet).where(Wallet.id == wallet_id, Wallet.user_id == user_id)
        return db.scalar(stmt)

    @staticmethod
    def get_by_name(db: Session, user_id: int, name: str) -> Wallet | None:
        stmt = select(Wallet).where(Wallet.user_id == user_id, Wallet.name == name)
        return db.scalar(stmt)

    @classmethod
    def list_with_balance(cls, db: Session, user_id: int) -> list[tuple[Wallet, int]]:
        net_delta = cls._net_delta_expr().label("net_delta")
        stmt = (
            select(Wallet, net_delta)
            .outerjoin(
                Transaction,
                (Transaction.wallet_id == Wallet.id) & (Transaction.user_id == user_id),
            )
            .where(Wallet.user_id == user_id)
            .group_by(Wallet.id)
            .order_by(Wallet.created_at.asc(), Wallet.id.asc())
        )
        rows = db.execute(stmt).all()
        return [(wallet, int(wallet.initial_balance) + int(delta)) for wallet, delta in rows]

    @classmethod
    def get_with_balance(
        cls, db: Session, user_id: int, wallet_id: int
    ) -> tuple[Wallet, int] | None:
        net_delta = cls._net_delta_expr().label("net_delta")
        stmt = (
            select(Wallet, net_delta)
            .outerjoin(
                Transaction,
                (Transaction.wallet_id == Wallet.id) & (Transaction.user_id == user_id),
            )
            .where(Wallet.id == wallet_id, Wallet.user_id == user_id)
            .group_by(Wallet.id)
        )
        row = db.execute(stmt).one_or_none()
        if row is None:
            return None
        wallet, delta = row
        return wallet, int(wallet.initial_balance) + int(delta)

    @staticmethod
    def has_transactions(db: Session, user_id: int, wallet_id: int) -> bool:
        stmt = (
            select(Transaction.id)
            .where(Transaction.wallet_id == wallet_id, Transaction.user_id == user_id)
            .limit(1)
        )
        return db.scalar(stmt) is not None

    @staticmethod
    def create(db: Session, *, user_id: int, name: str, initial_balance: int) -> Wallet:
        wallet = Wallet(user_id=user_id, name=name, initial_balance=initial_balance)
        db.add(wallet)
        db.commit()
        db.refresh(wallet)
        return wallet

    @staticmethod
    def save(db: Session, wallet: Wallet) -> Wallet:
        db.add(wallet)
        db.commit()
        db.refresh(wallet)
        return wallet

    @staticmethod
    def delete(db: Session, wallet: Wallet) -> None:
        db.delete(wallet)
        db.commit()
