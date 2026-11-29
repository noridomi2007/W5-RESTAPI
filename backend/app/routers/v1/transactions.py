from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user
from app.db.session import get_db
from app.models.enums import TransactionType
from app.models.user import User
from app.schemas.common import NonNegativeMoney
from app.schemas.transaction import (
    PaginatedTransactionsResponse,
    TransactionCreate,
    TransactionFilterParams,
    TransactionResponse,
    TransactionUpdate,
)
from app.services.transaction_service import TransactionService

router = APIRouter(prefix="/transactions", tags=["Transactions"])


@router.get(
    "",
    response_model=PaginatedTransactionsResponse,
    status_code=status.HTTP_200_OK,
    summary="List transactions with filtering, sorting, and pagination",
)
def list_transactions(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
    date_from: Annotated[
        date | None, Query(description="Inclusive start date (YYYY-MM-DD)")
    ] = None,
    date_to: Annotated[date | None, Query(description="Inclusive end date (YYYY-MM-DD)")] = None,
    type: Annotated[
        TransactionType | None, Query(description="Filter by income or expense")
    ] = None,
    category_id: Annotated[int | None, Query(gt=0)] = None,
    wallet_id: Annotated[int | None, Query(gt=0)] = None,
    search: Annotated[str | None, Query(max_length=200, description="Search inside note")] = None,
    min_amount: Annotated[NonNegativeMoney | None, Query()] = None,
    max_amount: Annotated[NonNegativeMoney | None, Query()] = None,
    sort_by: Annotated[Literal["occurred_at", "amount", "created_at"], Query()] = "occurred_at",
    sort_order: Annotated[Literal["asc", "desc"], Query()] = "desc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> PaginatedTransactionsResponse:
    filters = TransactionFilterParams(
        date_from=date_from,
        date_to=date_to,
        type=type,
        category_id=category_id,
        wallet_id=wallet_id,
        search=search,
        min_amount=min_amount,
        max_amount=max_amount,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
    return TransactionService.list_transactions(db, current_user.id, filters)


@router.post(
    "",
    response_model=TransactionResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new transaction",
)
def create_transaction(
    payload: TransactionCreate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> TransactionResponse:
    return TransactionService.create_transaction(db, current_user.id, payload)


@router.get(
    "/{transaction_id}",
    response_model=TransactionResponse,
    status_code=status.HTTP_200_OK,
    summary="Get a transaction by ID",
)
def get_transaction(
    transaction_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> TransactionResponse:
    return TransactionService.get_transaction(db, current_user.id, transaction_id)


@router.patch(
    "/{transaction_id}",
    response_model=TransactionResponse,
    status_code=status.HTTP_200_OK,
    summary="Update a transaction",
)
def update_transaction(
    transaction_id: int,
    payload: TransactionUpdate,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> TransactionResponse:
    return TransactionService.update_transaction(db, current_user.id, transaction_id, payload)


@router.delete(
    "/{transaction_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a transaction",
)
def delete_transaction(
    transaction_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    TransactionService.delete_transaction(db, current_user.id, transaction_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
