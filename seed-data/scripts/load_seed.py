import argparse
import asyncio
import json
from datetime import datetime

import asyncpg


async def load_seed(dsn: str, path: str) -> None:
    conn = await asyncpg.connect(dsn)

    with open(path, "r", encoding="utf-8") as f:
        seed = json.load(f)

    mood_by_device = {d["id"]: d["mood_id"] for d in seed["devices"]}

    async with conn.transaction():
        device_rows = [(d["id"], d["installation_id"]) for d in seed["devices"]]
        await conn.executemany(
            """
            INSERT INTO devices (id, installation_id, platform, app_version, created_at, last_seen_at, is_active)
            VALUES ($1::uuid, $2, 'ios', '0.1.0', NOW(), NOW(), true)
            ON CONFLICT (id) DO NOTHING
            """,
            device_rows,
        )

        profile_rows = [(d["id"], d["age_band_id"], d["life_stage_id"]) for d in seed["devices"]]
        await conn.executemany(
            """
            INSERT INTO onboarding_profiles (id, device_id, age_band_id, life_stage_id, created_at, updated_at)
            VALUES (gen_random_uuid(), $1::uuid, $2, $3, NOW(), NOW())
            ON CONFLICT (device_id) DO NOTHING
            """,
            profile_rows,
        )

        seen_sessions: set[str] = set()
        session_rows = []
        for point in seed["points"]:
            sid = point["session_id"]
            if sid in seen_sessions:
                continue
            seen_sessions.add(sid)
            session_rows.append((sid, point["device_id"], mood_by_device.get(point["device_id"], 1)))
        await conn.executemany(
            """
            INSERT INTO tracking_sessions (id, device_id, mood_id, started_at, consent_version, consent_payload)
            VALUES ($1::uuid, $2::uuid, $3, NOW(), 'placeholder-v1', '{"accepted": true}')
            ON CONFLICT (id) DO NOTHING
            """,
            session_rows,
        )

        point_rows = [
            (
                point["session_id"],
                point["device_id"],
                datetime.fromisoformat(point["recorded_at"]),
                float(point["lat"]),
                float(point["lon"]),
            )
            for point in seed["points"]
        ]
        await conn.executemany(
            """
            INSERT INTO geo_points (
                session_id, device_id, recorded_at, latitude, longitude, geom, source
            )
            VALUES (
                $1::uuid,
                $2::uuid,
                $3::timestamptz,
                $4::double precision,
                $5::double precision,
                ST_GeogFromText('POINT(' || ($5::double precision)::text || ' ' || ($4::double precision)::text || ')'),
                'gps'
            )
            """,
            point_rows,
        )

    await conn.close()
    print(f"Loaded {len(device_rows)} devices, {len(session_rows)} sessions, {len(point_rows)} points")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dsn", required=True)
    parser.add_argument("--path", default="seed-data/sql/porto_heli_seed.json")
    args = parser.parse_args()
    asyncio.run(load_seed(args.dsn, args.path))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--dsn", required=True)
    parser.add_argument("--path", default="seed-data/sql/porto_heli_seed.json")
    args = parser.parse_args()
    asyncio.run(load_seed(args.dsn, args.path))
