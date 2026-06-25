import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.models import (
    Device,
    GeoPoint,
    OnboardingProfile,
    OnboardingProfileAesthetic,
    OnboardingProfileInterest,
    OnboardingProfileMusic,
    Platform,
    TrackingSession,
)
from app.schemas.device import (
    DeviceCreateRequest,
    DeviceResponse,
    OnboardingResponse,
    OnboardingUpsertRequest,
)

router = APIRouter()


@router.post("", response_model=DeviceResponse)
async def create_device(payload: DeviceCreateRequest, db: AsyncSession = Depends(get_db)) -> DeviceResponse:
    try:
        platform = Platform(payload.platform)
    except ValueError:
        platform = Platform.unknown

    stmt = select(Device).where(Device.installation_id == payload.installation_id)
    existing = (await db.execute(stmt)).scalar_one_or_none()
    if existing:
        existing.platform = platform
        existing.app_version = payload.app_version
        existing.is_active = True
        existing.last_seen_at = datetime.now(timezone.utc)
        await db.commit()
        return DeviceResponse(
            id=existing.id,
            installation_id=existing.installation_id,
            platform=existing.platform.value,
            app_version=existing.app_version,
            onboarding_completed=existing.onboarding_completed_at is not None,
            created_at=existing.created_at,
        )

    device = Device(
        installation_id=payload.installation_id,
        platform=platform,
        app_version=payload.app_version,
    )
    db.add(device)
    await db.commit()
    await db.refresh(device)

    return DeviceResponse(
        id=device.id,
        installation_id=device.installation_id,
        platform=device.platform.value,
        app_version=device.app_version,
        onboarding_completed=False,
        created_at=device.created_at,
    )


@router.get("/{device_id}", response_model=DeviceResponse)
async def get_device(device_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> DeviceResponse:
    device = await db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=404, detail="device not found")

    return DeviceResponse(
        id=device.id,
        installation_id=device.installation_id,
        platform=device.platform.value,
        app_version=device.app_version,
        onboarding_completed=device.onboarding_completed_at is not None,
        created_at=device.created_at,
    )


@router.put("/{device_id}/onboarding", response_model=OnboardingResponse)
async def upsert_onboarding(
    device_id: uuid.UUID,
    payload: OnboardingUpsertRequest,
    db: AsyncSession = Depends(get_db),
) -> OnboardingResponse:
    if len(payload.interest_ids) > 2:
        raise HTTPException(status_code=400, detail="interest_ids supports max 2 values")

    device = await db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=404, detail="device not found")

    stmt = select(OnboardingProfile).where(OnboardingProfile.device_id == device_id)
    profile = (await db.execute(stmt)).scalar_one_or_none()

    if not profile:
        profile = OnboardingProfile(
            device_id=device_id,
            age_band_id=payload.age_band_id,
            life_stage_id=payload.life_stage_id,
        )
        db.add(profile)
        await db.flush()
    else:
        profile.age_band_id = payload.age_band_id
        profile.life_stage_id = payload.life_stage_id

    await db.execute(delete(OnboardingProfileInterest).where(OnboardingProfileInterest.profile_id == profile.id))
    await db.execute(delete(OnboardingProfileMusic).where(OnboardingProfileMusic.profile_id == profile.id))
    await db.execute(delete(OnboardingProfileAesthetic).where(OnboardingProfileAesthetic.profile_id == profile.id))

    for interest_id in payload.interest_ids:
        db.add(OnboardingProfileInterest(profile_id=profile.id, interest_id=interest_id))

    for music_genre_id in payload.music_genre_ids:
        db.add(OnboardingProfileMusic(profile_id=profile.id, music_genre_id=music_genre_id))

    for aesthetic_id in payload.aesthetic_ids:
        db.add(OnboardingProfileAesthetic(profile_id=profile.id, aesthetic_id=aesthetic_id))

    device.onboarding_completed_at = datetime.now(timezone.utc)
    device.last_seen_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(profile)

    return OnboardingResponse(
        device_id=device_id,
        age_band_id=profile.age_band_id,
        life_stage_id=profile.life_stage_id,
        interest_ids=payload.interest_ids,
        music_genre_ids=payload.music_genre_ids,
        aesthetic_ids=payload.aesthetic_ids,
        updated_at=profile.updated_at,
    )


@router.get("/{device_id}/onboarding", response_model=OnboardingResponse)
async def get_onboarding(device_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> OnboardingResponse:
    device = await db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=404, detail="device not found")

    profile = (
        await db.execute(select(OnboardingProfile).where(OnboardingProfile.device_id == device_id))
    ).scalar_one_or_none()
    if not profile:
        raise HTTPException(status_code=404, detail="onboarding not found")

    interest_ids = list(
        (
            await db.execute(
                select(OnboardingProfileInterest.interest_id).where(OnboardingProfileInterest.profile_id == profile.id)
            )
        ).scalars()
    )
    music_genre_ids = list(
        (
            await db.execute(
                select(OnboardingProfileMusic.music_genre_id).where(OnboardingProfileMusic.profile_id == profile.id)
            )
        ).scalars()
    )
    aesthetic_ids = list(
        (
            await db.execute(
                select(OnboardingProfileAesthetic.aesthetic_id).where(OnboardingProfileAesthetic.profile_id == profile.id)
            )
        ).scalars()
    )

    return OnboardingResponse(
        device_id=device_id,
        age_band_id=profile.age_band_id,
        life_stage_id=profile.life_stage_id,
        interest_ids=interest_ids,
        music_genre_ids=music_genre_ids,
        aesthetic_ids=aesthetic_ids,
        updated_at=profile.updated_at,
    )


@router.delete("/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device(device_id: uuid.UUID, db: AsyncSession = Depends(get_db)) -> Response:
    device = await db.get(Device, device_id)
    if not device:
        raise HTTPException(status_code=404, detail="device not found")

    await db.execute(delete(GeoPoint).where(GeoPoint.device_id == device_id))
    await db.execute(delete(TrackingSession).where(TrackingSession.device_id == device_id))

    profile = (
        await db.execute(select(OnboardingProfile).where(OnboardingProfile.device_id == device_id))
    ).scalar_one_or_none()
    if profile:
        await db.execute(delete(OnboardingProfile).where(OnboardingProfile.id == profile.id))

    await db.execute(delete(Device).where(Device.id == device_id))
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
