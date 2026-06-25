import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import get_db
from app.models.models import Device, GeoPoint, SourceType, StopReason, TrackingSession
from app.schemas.tracking import (
    BatchPointUploadRequest,
    BatchPointUploadResponse,
    TrackingStartRequest,
    TrackingStartResponse,
    TrackingStopRequest,
)

router = APIRouter()


@router.post("/sessions/start", response_model=TrackingStartResponse)
async def start_session(payload: TrackingStartRequest, db: AsyncSession = Depends(get_db)) -> TrackingStartResponse:
    device = await db.get(Device, payload.device_id)
    if not device:
        raise HTTPException(status_code=404, detail="device not found")

    stale_cutoff = datetime.now(timezone.utc)
    active_stmt = select(TrackingSession).where(
        and_(TrackingSession.device_id == payload.device_id, TrackingSession.stopped_at.is_(None))
    )
    active_session = (await db.execute(active_stmt)).scalar_one_or_none()
    if active_session:
        active_session.stopped_at = stale_cutoff
        active_session.stop_reason = StopReason.app_background

    session = TrackingSession(
        device_id=payload.device_id,
        mood_id=payload.mood_id,
        consent_version=settings.consent_version,
        consent_payload={"text": "placeholder consent copy", "accepted": True},
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)

    return TrackingStartResponse(
        session_id=session.id,
        started_at=session.started_at,
        consent_version=session.consent_version,
    )


@router.post("/sessions/{session_id}/stop")
async def stop_session(
    session_id: uuid.UUID,
    payload: TrackingStopRequest,
    db: AsyncSession = Depends(get_db),
) -> dict[str, str]:
    session = await db.get(TrackingSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="session not found")

    if session.stopped_at is None:
        session.stopped_at = datetime.now(timezone.utc)
        try:
            session.stop_reason = StopReason(payload.stop_reason)
        except ValueError:
            session.stop_reason = StopReason.system
        await db.commit()

    return {"status": "stopped"}


@router.post("/sessions/{session_id}/points:batch", response_model=BatchPointUploadResponse)
async def upload_points(
    session_id: uuid.UUID,
    payload: BatchPointUploadRequest,
    db: AsyncSession = Depends(get_db),
) -> BatchPointUploadResponse:
    if len(payload.points) > 200:
        raise HTTPException(status_code=400, detail="maximum batch size is 200")

    session = await db.get(TrackingSession, session_id)
    if not session:
        raise HTTPException(status_code=404, detail="session not found")

    if session.stopped_at is not None:
        raise HTTPException(status_code=409, detail="session already stopped")

    if payload.device_id != session.device_id:
        raise HTTPException(status_code=409, detail="device_id does not match session")

    for point in payload.points:
        source = SourceType.gps
        try:
            source = SourceType(point.source)
        except ValueError:
            source = SourceType.gps

        geo = GeoPoint(
            session_id=session_id,
            device_id=session.device_id,
            recorded_at=point.timestamp,
            latitude=point.latitude,
            longitude=point.longitude,
            geom=f"SRID=4326;POINT({point.longitude} {point.latitude})",
            accuracy_m=point.accuracy_m,
            speed_m_s=point.speed_m_s,
            heading_deg=point.heading_deg,
            altitude_m=point.altitude_m,
            source=source,
        )
        db.add(geo)

    device = await db.get(Device, session.device_id)
    if device:
        device.last_seen_at = datetime.now(timezone.utc)

    await db.commit()

    retention_sql = text(
        """
        DELETE FROM geo_points
        WHERE recorded_at < NOW() - (:hours || ' hours')::interval
        """
    )
    await db.execute(retention_sql, {"hours": str(settings.raw_geo_retention_hours)})
    await db.commit()

    return BatchPointUploadResponse(accepted_count=len(payload.points))
