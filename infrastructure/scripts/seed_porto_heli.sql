-- Generate ~2500 geo_points around Porto Heli (37.3279 N, 23.1438 E)
-- spread from NOW() to tomorrow 22:00 Europe/Athens (= +~31.5h UTC).
-- Re-uses random existing tracking_sessions whose device has an onboarding_profile
-- so the cluster query (which INNER JOINs onboarding_profiles) can pick them up.

BEGIN;

WITH eligible AS (
    SELECT ts.id AS session_id,
           ts.device_id,
           row_number() OVER (ORDER BY ts.id) - 1 AS rn,
           count(*) OVER ()                       AS total
    FROM tracking_sessions ts
    JOIN onboarding_profiles op ON op.device_id = ts.device_id
),
hotspots(idx, lat, lon, lat_jitter, lon_jitter) AS (
    VALUES
        (1, 37.3279, 23.1438, 0.0030, 0.0040),  -- Porto Heli marina (dense)
        (2, 37.3340, 23.1500, 0.0025, 0.0030),  -- Costa beach
        (3, 37.3200, 23.1555, 0.0025, 0.0030),  -- Hinitsa peninsula
        (4, 37.3250, 23.1395, 0.0020, 0.0025),  -- Hotel strip
        (5, 37.3220, 23.1380, 0.0020, 0.0025),  -- South village
        (6, 37.3305, 23.1465, 0.0020, 0.0025)   -- North bay
),
gen AS (
    SELECT i,
           random() * 31.5                       AS hours_offset,
           floor(random() * 6 + 1)::int          AS hot_idx,
           (random() - 0.5) * 2                  AS lat_n,
           (random() - 0.5) * 2                  AS lon_n,
           floor(random() * (SELECT max(total) FROM eligible))::int AS pick_rn
    FROM generate_series(1, 2500) g(i)
),
points AS (
    SELECT g.i,
           g.hours_offset,
           h.lat + g.lat_n * h.lat_jitter        AS lat,
           h.lon + g.lon_n * h.lon_jitter        AS lon,
           g.pick_rn
    FROM gen g
    JOIN hotspots h ON h.idx = g.hot_idx
)
INSERT INTO geo_points (session_id, device_id, recorded_at, latitude, longitude, geom, source)
SELECT
    e.session_id,
    e.device_id,
    NOW() + (p.hours_offset || ' hours')::interval,
    p.lat,
    p.lon,
    ST_SetSRID(ST_MakePoint(p.lon, p.lat), 4326)::geography,
    (ARRAY['gps','fused','network']::source_type_enum[])[1 + floor(random()*3)::int]
FROM points p
JOIN eligible e ON e.rn = p.pick_rn;

-- Summary
SELECT
    count(*)                                        AS inserted,
    min(recorded_at)                                AS min_ts,
    max(recorded_at)                                AS max_ts,
    round(min(latitude)::numeric, 4)                AS min_lat,
    round(max(latitude)::numeric, 4)                AS max_lat,
    round(min(longitude)::numeric, 4)               AS min_lon,
    round(max(longitude)::numeric, 4)               AS max_lon
FROM geo_points
WHERE recorded_at > NOW() - interval '5 seconds';

COMMIT;
