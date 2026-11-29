from fastapi import APIRouter

from app.routers.v1.auth import router as auth_router
from app.routers.v1.budgets import router as budgets_router
from app.routers.v1.categories import router as categories_router
from app.routers.v1.reports import router as reports_router
from app.routers.v1.transactions import router as transactions_router
from app.routers.v1.wallets import router as wallets_router

api_router = APIRouter()
api_router.include_router(auth_router)
api_router.include_router(wallets_router)
api_router.include_router(categories_router)
api_router.include_router(transactions_router)
api_router.include_router(budgets_router)
api_router.include_router(reports_router)
