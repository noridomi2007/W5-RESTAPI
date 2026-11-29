from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.wallet import WalletCreate, WalletResponse, WalletUpdate
from app.services.wallet_service import WalletService

router = APIRouter(prefix="/wallets", tags=["Wallets"])


@router.get(
    "",
    response_model=list[WalletResponse],
    status_code=status.HTTP_200_OK,
    summary="List user wallets with computed balances",
)
def list_wallets(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[WalletResponse]:
    return WalletService.list_wallets(db, current_user.id)


@router.post(
    "",
    response_model=WalletResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new wallet",
)
def create_wallet(
    payload: WalletCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> WalletResponse:
    return WalletService.create_wallet(db, current_user.id, payload)


@router.get(
    "/{wallet_id}",
    response_model=WalletResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a wallet by ID",
)
def get_wallet(
    wallet_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> WalletResponse:
    return WalletService.get_wallet(db, current_user.id, wallet_id)


@router.patch(
    "/{wallet_id}",
    response_model=WalletResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a wallet",
)
def update_wallet(
    wallet_id: int,
    payload: WalletUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> WalletResponse:
    return WalletService.update_wallet(db, current_user.id, wallet_id, payload)


@router.delete(
    "/{wallet_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a wallet",
)
def delete_wallet(
    wallet_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    WalletService.delete_wallet(db, current_user.id, wallet_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
