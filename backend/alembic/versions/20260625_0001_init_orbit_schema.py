"""init orbit schema

Revision ID: 20260625_0001
Revises: 
Create Date: 2026-06-25
"""

from alembic import op
import sqlalchemy as sa
from geoalchemy2 import Geography
from sqlalchemy.dialects import postgresql

revision = "20260625_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS postgis")

    platform_enum = sa.Enum("ios", "android", "unknown", name="platform_enum")
    stop_reason_enum = sa.Enum(
        "explicit_stop", "app_closed", "app_terminated", "app_background", "system", name="stop_reason_enum"
    )
    source_type_enum = sa.Enum("gps", "fused", "network", name="source_type_enum")

    op.create_table(
        "devices",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("installation_id", sa.String(length=128), nullable=False),
        sa.Column("platform", platform_enum, nullable=False),
        sa.Column("app_version", sa.String(length=32), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("last_seen_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("onboarding_completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.text("true")),
    )
    op.create_index("ix_devices_installation_id", "devices", ["installation_id"], unique=True)

    op.create_table(
        "age_bands",
        sa.Column("id", sa.SmallInteger(), primary_key=True),
        sa.Column("code", sa.String(length=64), nullable=False, unique=True),
        sa.Column("label", sa.String(length=64), nullable=False),
    )
    op.create_table(
        "life_stages",
        sa.Column("id", sa.SmallInteger(), primary_key=True),
        sa.Column("code", sa.String(length=64), nullable=False, unique=True),
        sa.Column("label", sa.String(length=64), nullable=False),
    )
    op.create_table(
        "interests",
        sa.Column("id", sa.SmallInteger(), primary_key=True),
        sa.Column("code", sa.String(length=128), nullable=False, unique=True),
        sa.Column("label", sa.String(length=128), nullable=False),
    )
    op.create_table(
        "music_genres",
        sa.Column("id", sa.SmallInteger(), primary_key=True),
        sa.Column("code", sa.String(length=128), nullable=False, unique=True),
        sa.Column("label", sa.String(length=128), nullable=False),
    )
    op.create_table(
        "aesthetics",
        sa.Column("id", sa.SmallInteger(), primary_key=True),
        sa.Column("code", sa.String(length=128), nullable=False, unique=True),
        sa.Column("label", sa.String(length=128), nullable=False),
    )
    op.create_table(
        "moods",
        sa.Column("id", sa.SmallInteger(), primary_key=True),
        sa.Column("code", sa.String(length=128), nullable=False, unique=True),
        sa.Column("label", sa.String(length=128), nullable=False),
    )

    op.create_table(
        "onboarding_profiles",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("device_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("devices.id"), nullable=False),
        sa.Column("age_band_id", sa.SmallInteger(), sa.ForeignKey("age_bands.id"), nullable=False),
        sa.Column("life_stage_id", sa.SmallInteger(), sa.ForeignKey("life_stages.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_onboarding_profiles_device_id", "onboarding_profiles", ["device_id"], unique=True)

    op.create_table(
        "onboarding_profile_interests",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("onboarding_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("interest_id", sa.SmallInteger(), sa.ForeignKey("interests.id"), nullable=False),
        sa.UniqueConstraint("profile_id", "interest_id", name="uq_profile_interest"),
    )
    op.create_index("ix_onboarding_profile_interests_profile_id", "onboarding_profile_interests", ["profile_id"])

    op.create_table(
        "onboarding_profile_music",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("onboarding_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("music_genre_id", sa.SmallInteger(), sa.ForeignKey("music_genres.id"), nullable=False),
        sa.UniqueConstraint("profile_id", "music_genre_id", name="uq_profile_music"),
    )
    op.create_index("ix_onboarding_profile_music_profile_id", "onboarding_profile_music", ["profile_id"])

    op.create_table(
        "onboarding_profile_aesthetics",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("profile_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("onboarding_profiles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("aesthetic_id", sa.SmallInteger(), sa.ForeignKey("aesthetics.id"), nullable=False),
        sa.UniqueConstraint("profile_id", "aesthetic_id", name="uq_profile_aesthetic"),
    )
    op.create_index("ix_onboarding_profile_aesthetics_profile_id", "onboarding_profile_aesthetics", ["profile_id"])

    op.create_table(
        "tracking_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("device_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("devices.id"), nullable=False),
        sa.Column("mood_id", sa.SmallInteger(), sa.ForeignKey("moods.id"), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("stopped_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("stop_reason", stop_reason_enum, nullable=True),
        sa.Column("consent_version", sa.String(length=64), nullable=False),
        sa.Column("consent_payload", sa.JSON(), nullable=False, server_default=sa.text("'{}'::json")),
    )
    op.create_index("ix_tracking_sessions_device_id", "tracking_sessions", ["device_id"])
    op.create_index("ix_tracking_sessions_started_at", "tracking_sessions", ["started_at"])
    op.create_index("ix_tracking_sessions_stopped_at", "tracking_sessions", ["stopped_at"])

    op.create_table(
        "geo_points",
        sa.Column("id", sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column("session_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("tracking_sessions.id"), nullable=False),
        sa.Column("device_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("devices.id"), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("geom", Geography(geometry_type="POINT", srid=4326), nullable=False),
        sa.Column("accuracy_m", sa.Float(), nullable=True),
        sa.Column("speed_m_s", sa.Float(), nullable=True),
        sa.Column("heading_deg", sa.Float(), nullable=True),
        sa.Column("altitude_m", sa.Float(), nullable=True),
        sa.Column("source", source_type_enum, nullable=False),
    )
    op.create_index("ix_geo_points_session_id", "geo_points", ["session_id"])
    op.create_index("ix_geo_points_device_id", "geo_points", ["device_id"])
    op.create_index("ix_geo_points_recorded_at", "geo_points", ["recorded_at"])
    op.execute("CREATE INDEX ix_geo_points_geom ON geo_points USING GIST (geom)")



def downgrade() -> None:
    op.drop_index("ix_geo_points_geom", table_name="geo_points")
    op.drop_table("geo_points")
    op.drop_table("tracking_sessions")
    op.drop_table("onboarding_profile_aesthetics")
    op.drop_table("onboarding_profile_music")
    op.drop_table("onboarding_profile_interests")
    op.drop_table("onboarding_profiles")
    op.drop_table("moods")
    op.drop_table("aesthetics")
    op.drop_table("music_genres")
    op.drop_table("interests")
    op.drop_table("life_stages")
    op.drop_table("age_bands")
    op.drop_index("ix_devices_installation_id", table_name="devices")
    op.drop_table("devices")

    source_type_enum = sa.Enum("gps", "fused", "network", name="source_type_enum")
    stop_reason_enum = sa.Enum(
        "explicit_stop", "app_closed", "app_terminated", "app_background", "system", name="stop_reason_enum"
    )
    platform_enum = sa.Enum("ios", "android", "unknown", name="platform_enum")
    source_type_enum.drop(op.get_bind(), checkfirst=True)
    stop_reason_enum.drop(op.get_bind(), checkfirst=True)
    platform_enum.drop(op.get_bind(), checkfirst=True)
