import uuid
from datetime import datetime

from pydantic import BaseModel


class DeviceCreateRequest(BaseModel):
    installation_id: str
    platform: str
    app_version: str = "0.0.0"


class DeviceResponse(BaseModel):
    id: uuid.UUID
    installation_id: str
    platform: str
    app_version: str
    onboarding_completed: bool
    created_at: datetime


class OnboardingUpsertRequest(BaseModel):
    age_band_id: int
    life_stage_id: int
    interest_ids: list[int]
    music_genre_ids: list[int]
    aesthetic_ids: list[int]


class OnboardingResponse(BaseModel):
    device_id: uuid.UUID
    age_band_id: int
    life_stage_id: int
    interest_ids: list[int]
    music_genre_ids: list[int]
    aesthetic_ids: list[int]
    updated_at: datetime
