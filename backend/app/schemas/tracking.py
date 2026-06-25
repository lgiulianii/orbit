import uuid
from datetime import datetime

from pydantic import BaseModel


class TrackingStartRequest(BaseModel):
    device_id: uuid.UUID
    mood_id: int


class TrackingStartResponse(BaseModel):
    session_id: uuid.UUID
    started_at: datetime
    consent_version: str


class TrackingStopRequest(BaseModel):
    stop_reason: str


class PointInput(BaseModel):
    latitude: float
    longitude: float
    timestamp: datetime
    accuracy_m: float | None = None
    speed_m_s: float | None = None
    heading_deg: float | None = None
    altitude_m: float | None = None
    source: str = "gps"


class BatchPointUploadRequest(BaseModel):
    device_id: uuid.UUID
    points: list[PointInput]


class BatchPointUploadResponse(BaseModel):
    accepted_count: int
