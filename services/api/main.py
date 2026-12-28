"""
Nexova Solutions — API Centralizada
FastAPI backend que expone datos de la empresa para dashboards y agentes.
"""

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import SQLModel

from app.api.router import api_router
from app.core.config import settings
from auth.dependencies import get_current_user
from auth.service import create_missing_profiles
from database import engine
from error_handlers import register_error_handlers
from inventory_models import Product, StockEntry, StockExit  # noqa: F401
from routers import auth, incident_manager, incidents, inventory, profiles, users


@asynccontextmanager
async def lifespan(app: FastAPI):
    SQLModel.metadata.create_all(engine)
    create_missing_profiles()
    yield


app = FastAPI(
    title="Nexova Solutions API",
    description="API centralizada para dashboards, agentes y automatizaciones de Nexova Solutions.",
    version="0.1.0",
    lifespan=lifespan,
)
register_error_handlers(app)

# CORS — mantener los orígenes locales actuales y permitir configuración por entorno.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Registrar la API versionada desde un único punto.
app.include_router(api_router, prefix="/api/v1")
# Keep the incident-analysis routes at the requested unversioned paths.
app.include_router(
    incidents.router,
    prefix="/api/incidents",
    tags=["Incidents"],
    dependencies=[Depends(get_current_user)],
)
app.include_router(
    incident_manager.router,
    prefix="/api/incidents",
    tags=["Incident management"],
    dependencies=[Depends(get_current_user)],
)

# ── Authentication & user management ──────────────────────────────────────
app.include_router(auth.router, prefix="/auth", tags=["Auth"])
app.include_router(users.router, prefix="/users", tags=["Users"])
app.include_router(profiles.router, prefix="/profiles", tags=["Profiles"])
app.include_router(inventory.router)


@app.get("/", tags=["Health"])
def root():
    return {
        "service": "Nexova Solutions API",
        "version": "0.1.0",
        "status": "running",
    }


@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok"}
