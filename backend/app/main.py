from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.v1 import auth, catalog, finance, inventory, orders, reports, retailers, system
from app.core.config import settings

app = FastAPI(
    title="Kalleshwara Pharma Care API",
    version="1.0.0",
    openapi_url="/api/v1/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_origin],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for router in (
    auth.router,
    catalog.router,
    retailers.router,
    inventory.router,
    orders.router,
    finance.router,
    reports.router,
    system.router,
):
    app.include_router(router, prefix="/api/v1")
