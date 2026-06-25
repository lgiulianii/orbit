from pydantic import BaseModel


class ClusterRequest(BaseModel):
    min_lon: float
    min_lat: float
    max_lon: float
    max_lat: float
    zoom: int
    mood_ids: list[int] = []
    age_band_ids: list[int] = []
    life_stage_ids: list[int] = []
    interest_ids: list[int] = []
    music_genre_ids: list[int] = []
    aesthetic_ids: list[int] = []


class ClusterItem(BaseModel):
    cluster_id: str
    latitude: float
    longitude: float
    device_count: int


class ClusterResponse(BaseModel):
    clusters: list[ClusterItem]


class PointsRequest(BaseModel):
    min_lon: float
    min_lat: float
    max_lon: float
    max_lat: float
    minutes: int = 60
    limit: int = 1000


class PointItem(BaseModel):
    point_id: str
    latitude: float
    longitude: float
    recorded_at: str


class PointsResponse(BaseModel):
    points: list[PointItem]
