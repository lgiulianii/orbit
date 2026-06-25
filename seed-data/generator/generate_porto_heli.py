import argparse
import json
import math
import random
import uuid
from dataclasses import asdict, dataclass
from datetime import datetime, timedelta, timezone

CENTER_LAT = 37.3279
CENTER_LON = 23.1438

HOTSPOTS = [
    ("center", 37.3269, 23.1424, 0.35),
    ("marina", 37.3252, 23.1458, 0.30),
    ("beach", 37.3335, 23.1492, 0.20),
    ("attractions", 37.3196, 23.1371, 0.15),
]


@dataclass
class DeviceSeed:
    id: str
    installation_id: str
    age_band_id: int
    life_stage_id: int
    mood_id: int


@dataclass
class PointSeed:
    session_id: str
    device_id: str
    lat: float
    lon: float
    recorded_at: str



def sample_hotspot() -> tuple[float, float]:
    r = random.random()
    total = 0.0
    for _, lat, lon, w in HOTSPOTS:
        total += w
        if r <= total:
            return lat, lon
    return CENTER_LAT, CENTER_LON



def jitter(lat: float, lon: float, meters: float) -> tuple[float, float]:
    angle = random.random() * 2 * math.pi
    dist = random.random() * meters
    dlat = (dist * math.cos(angle)) / 111_320
    dlon = (dist * math.sin(angle)) / (111_320 * math.cos(math.radians(lat)))
    return lat + dlat, lon + dlon



def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--devices", type=int, default=1500)
    parser.add_argument("--seed", type=int, default=20260625)
    parser.add_argument("--output", type=str, default="seed-data/sql/porto_heli_seed.json")
    args = parser.parse_args()

    random.seed(args.seed)

    now = datetime.now(timezone.utc)
    devices: list[DeviceSeed] = []
    points: list[PointSeed] = []

    for _ in range(args.devices):
        device_id = str(uuid.uuid4())
        installation_id = str(uuid.uuid4())
        age_band_id = random.randint(1, 5)
        life_stage_id = random.randint(1, 4)
        mood_id = random.randint(1, 7)

        devices.append(
            DeviceSeed(
                id=device_id,
                installation_id=installation_id,
                age_band_id=age_band_id,
                life_stage_id=life_stage_id,
                mood_id=mood_id,
            )
        )

        session_id = str(uuid.uuid4())
        session_start = now - timedelta(minutes=random.randint(0, 55))
        base_lat, base_lon = sample_hotspot()

        for i in range(random.randint(10, 28)):
            lat, lon = jitter(base_lat, base_lon, meters=220)
            ts = session_start + timedelta(seconds=i * random.randint(12, 25))
            points.append(
                PointSeed(
                    session_id=session_id,
                    device_id=device_id,
                    lat=lat,
                    lon=lon,
                    recorded_at=ts.isoformat(),
                )
            )

    payload = {
        "seed": args.seed,
        "generated_at": now.isoformat(),
        "devices": [asdict(d) for d in devices],
        "points": [asdict(p) for p in points],
    }

    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(payload, f)

    print(f"Generated {len(devices)} devices and {len(points)} points at {args.output}")


if __name__ == "__main__":
    main()
