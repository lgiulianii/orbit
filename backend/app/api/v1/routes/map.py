from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.db.session import get_db
from app.schemas.map import (
    ClusterItem,
    ClusterRequest,
    ClusterResponse,
    PointItem,
    PointsRequest,
    PointsResponse,
)

router = APIRouter()


def grid_size_for_zoom(zoom: int) -> float:
    if zoom >= 16:
        return 0.0004
    if zoom >= 14:
        return 0.0008
    if zoom >= 12:
        return 0.0015
    return 0.003


def min_devices_for_zoom(zoom: int, configured: int) -> int:
    """Scale min_devices with zoom so clusters stay visible when zooming in.

    Grid cells shrink ~4x for each two zoom steps, so demanding the same
    threshold at every zoom hides almost every cluster at high zoom.
    """
    if zoom >= 16:
        return max(2, configured // 5)
    if zoom >= 14:
        return max(2, configured // 3)
    if zoom >= 12:
        return max(3, configured // 2)
    return configured


@router.post("/clusters", response_model=ClusterResponse)
async def clusters(payload: ClusterRequest, db: AsyncSession = Depends(get_db)) -> ClusterResponse:
    grid_size = grid_size_for_zoom(payload.zoom)
    min_devices = min_devices_for_zoom(payload.zoom, settings.cluster_min_devices)

    sql = text(
        """
        WITH scoped_points AS (
          SELECT DISTINCT gp.device_id,
                 gp.geom::geometry AS geom
          FROM geo_points gp
          JOIN tracking_sessions ts ON ts.id = gp.session_id
          JOIN onboarding_profiles op ON op.device_id = gp.device_id
          LEFT JOIN onboarding_profile_interests opi ON opi.profile_id = op.id
          LEFT JOIN onboarding_profile_music opm ON opm.profile_id = op.id
          LEFT JOIN onboarding_profile_aesthetics opa ON opa.profile_id = op.id
          WHERE gp.recorded_at >= NOW() - (:minutes || ' minutes')::interval
            AND ST_Intersects(
                  gp.geom::geometry,
                  ST_MakeEnvelope(:min_lon, :min_lat, :max_lon, :max_lat, 4326)
                )
            AND (:mood_ids_len = 0 OR ts.mood_id = ANY(:mood_ids))
            AND (:age_len = 0 OR op.age_band_id = ANY(:age_ids))
            AND (:stage_len = 0 OR op.life_stage_id = ANY(:stage_ids))
            AND (:interest_len = 0 OR opi.interest_id = ANY(:interest_ids))
            AND (:music_len = 0 OR opm.music_genre_id = ANY(:music_ids))
            AND (:aesthetic_len = 0 OR opa.aesthetic_id = ANY(:aesthetic_ids))
        ), bucketed AS (
          SELECT
            ST_SnapToGrid(geom, :grid_size, :grid_size) AS bucket,
            COUNT(DISTINCT device_id) AS device_count,
            ST_Centroid(ST_Collect(geom)) AS center
          FROM scoped_points
          GROUP BY bucket
          HAVING COUNT(DISTINCT device_id) >= :min_devices
        )
        SELECT
          ST_Y(center) AS latitude,
          ST_X(center) AS longitude,
          device_count
        FROM bucketed
        ORDER BY device_count DESC
        LIMIT 200
        """
    )

    params = {
        "minutes": str(settings.cluster_time_window_minutes),
        "min_lon": payload.min_lon,
        "min_lat": payload.min_lat,
        "max_lon": payload.max_lon,
        "max_lat": payload.max_lat,
        "grid_size": grid_size,
        "min_devices": min_devices,
        "mood_ids": payload.mood_ids,
        "mood_ids_len": len(payload.mood_ids),
        "age_ids": payload.age_band_ids,
        "age_len": len(payload.age_band_ids),
        "stage_ids": payload.life_stage_ids,
        "stage_len": len(payload.life_stage_ids),
        "interest_ids": payload.interest_ids,
        "interest_len": len(payload.interest_ids),
        "music_ids": payload.music_genre_ids,
        "music_len": len(payload.music_genre_ids),
        "aesthetic_ids": payload.aesthetic_ids,
        "aesthetic_len": len(payload.aesthetic_ids),
    }

    rows = (await db.execute(sql, params)).mappings().all()

    clusters = [
        ClusterItem(
            cluster_id=f"cluster-{idx}",
            latitude=float(r["latitude"]),
            longitude=float(r["longitude"]),
            device_count=int(r["device_count"]),
        )
        for idx, r in enumerate(rows)
    ]
    return ClusterResponse(clusters=clusters)


@router.post("/points", response_model=PointsResponse)
async def raw_points(payload: PointsRequest, db: AsyncSession = Depends(get_db)) -> PointsResponse:
    """Return raw geo_points in a bbox over the last `minutes` window.

    Useful for debug overlays so the client can see exactly where data exists
    before aggregation into clusters.
    """
    limit = max(1, min(payload.limit, 5000))
    minutes = max(1, min(payload.minutes, 24 * 60))

    sql = text(
        """
        SELECT gp.id::text AS point_id,
               gp.latitude,
               gp.longitude,
               gp.recorded_at
        FROM geo_points gp
        WHERE gp.recorded_at >= NOW() - (:minutes || ' minutes')::interval
          AND ST_Intersects(
                gp.geom::geometry,
                ST_MakeEnvelope(:min_lon, :min_lat, :max_lon, :max_lat, 4326)
              )
        ORDER BY gp.recorded_at DESC
        LIMIT :limit
        """
    )
    params = {
        "minutes": str(minutes),
        "min_lon": payload.min_lon,
        "min_lat": payload.min_lat,
        "max_lon": payload.max_lon,
        "max_lat": payload.max_lat,
        "limit": limit,
    }
    rows = (await db.execute(sql, params)).mappings().all()
    points = [
        PointItem(
            point_id=r["point_id"],
            latitude=float(r["latitude"]),
            longitude=float(r["longitude"]),
            recorded_at=r["recorded_at"].isoformat(),
        )
        for r in rows
    ]
    return PointsResponse(points=points)
