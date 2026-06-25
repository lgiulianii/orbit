from fastapi import APIRouter

from app.api.v1.routes import devices, filters, map, tracking

api_router = APIRouter()
api_router.include_router(devices.router, prefix="/devices", tags=["devices"])
api_router.include_router(tracking.router, prefix="/tracking", tags=["tracking"])
api_router.include_router(map.router, prefix="/map", tags=["map"])
api_router.include_router(filters.router, prefix="/filters", tags=["filters"])
