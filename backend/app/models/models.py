import enum
import uuid
from datetime import datetime

from geoalchemy2 import Geography
from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class Platform(str, enum.Enum):
    ios = "ios"
    android = "android"
    unknown = "unknown"


class StopReason(str, enum.Enum):
    explicit_stop = "explicit_stop"
    app_closed = "app_closed"
    app_terminated = "app_terminated"
    app_background = "app_background"
    system = "system"


class SourceType(str, enum.Enum):
    gps = "gps"
    fused = "fused"
    network = "network"


class Device(Base):
    __tablename__ = "devices"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    installation_id: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    platform: Mapped[Platform] = mapped_column(Enum(Platform, name="platform_enum"), default=Platform.unknown)
    app_version: Mapped[str] = mapped_column(String(32), default="0.0.0")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    onboarding_completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    onboarding: Mapped["OnboardingProfile | None"] = relationship(back_populates="device", uselist=False)
    sessions: Mapped[list["TrackingSession"]] = relationship(back_populates="device")


class AgeBand(Base):
    __tablename__ = "age_bands"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    code: Mapped[str] = mapped_column(String(64), unique=True)
    label: Mapped[str] = mapped_column(String(64))


class LifeStage(Base):
    __tablename__ = "life_stages"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    code: Mapped[str] = mapped_column(String(64), unique=True)
    label: Mapped[str] = mapped_column(String(64))


class Interest(Base):
    __tablename__ = "interests"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    code: Mapped[str] = mapped_column(String(128), unique=True)
    label: Mapped[str] = mapped_column(String(128))


class MusicGenre(Base):
    __tablename__ = "music_genres"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    code: Mapped[str] = mapped_column(String(128), unique=True)
    label: Mapped[str] = mapped_column(String(128))


class Aesthetic(Base):
    __tablename__ = "aesthetics"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    code: Mapped[str] = mapped_column(String(128), unique=True)
    label: Mapped[str] = mapped_column(String(128))


class Mood(Base):
    __tablename__ = "moods"

    id: Mapped[int] = mapped_column(SmallInteger, primary_key=True)
    code: Mapped[str] = mapped_column(String(128), unique=True)
    label: Mapped[str] = mapped_column(String(128))


class OnboardingProfile(Base):
    __tablename__ = "onboarding_profiles"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    device_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("devices.id"), unique=True, index=True)
    age_band_id: Mapped[int] = mapped_column(SmallInteger, ForeignKey("age_bands.id"))
    life_stage_id: Mapped[int] = mapped_column(SmallInteger, ForeignKey("life_stages.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=False,
    )

    device: Mapped[Device] = relationship(back_populates="onboarding")


class OnboardingProfileInterest(Base):
    __tablename__ = "onboarding_profile_interests"
    __table_args__ = (UniqueConstraint("profile_id", "interest_id", name="uq_profile_interest"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("onboarding_profiles.id", ondelete="CASCADE"), index=True)
    interest_id: Mapped[int] = mapped_column(SmallInteger, ForeignKey("interests.id"), index=True)


class OnboardingProfileMusic(Base):
    __tablename__ = "onboarding_profile_music"
    __table_args__ = (UniqueConstraint("profile_id", "music_genre_id", name="uq_profile_music"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("onboarding_profiles.id", ondelete="CASCADE"), index=True)
    music_genre_id: Mapped[int] = mapped_column(SmallInteger, ForeignKey("music_genres.id"), index=True)


class OnboardingProfileAesthetic(Base):
    __tablename__ = "onboarding_profile_aesthetics"
    __table_args__ = (UniqueConstraint("profile_id", "aesthetic_id", name="uq_profile_aesthetic"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    profile_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("onboarding_profiles.id", ondelete="CASCADE"), index=True)
    aesthetic_id: Mapped[int] = mapped_column(SmallInteger, ForeignKey("aesthetics.id"), index=True)


class TrackingSession(Base):
    __tablename__ = "tracking_sessions"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    device_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("devices.id"), index=True)
    mood_id: Mapped[int] = mapped_column(SmallInteger, ForeignKey("moods.id"), index=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), index=True)
    stopped_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    stop_reason: Mapped[StopReason | None] = mapped_column(Enum(StopReason, name="stop_reason_enum"), nullable=True)
    consent_version: Mapped[str] = mapped_column(String(64), default="placeholder-v1")
    consent_payload: Mapped[dict] = mapped_column(JSON, default=dict)

    device: Mapped[Device] = relationship(back_populates="sessions")
    points: Mapped[list["GeoPoint"]] = relationship(back_populates="session")


class GeoPoint(Base):
    __tablename__ = "geo_points"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    session_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("tracking_sessions.id"), index=True)
    device_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("devices.id"), index=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    latitude: Mapped[float] = mapped_column(Float)
    longitude: Mapped[float] = mapped_column(Float)
    geom = mapped_column(Geography(geometry_type="POINT", srid=4326, spatial_index=True))
    accuracy_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    speed_m_s: Mapped[float | None] = mapped_column(Float, nullable=True)
    heading_deg: Mapped[float | None] = mapped_column(Float, nullable=True)
    altitude_m: Mapped[float | None] = mapped_column(Float, nullable=True)
    source: Mapped[SourceType] = mapped_column(Enum(SourceType, name="source_type_enum"), default=SourceType.gps)

    session: Mapped[TrackingSession] = relationship(back_populates="points")
