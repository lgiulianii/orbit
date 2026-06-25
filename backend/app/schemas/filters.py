from pydantic import BaseModel


class FilterValue(BaseModel):
    id: int
    code: str
    label: str


class FiltersResponse(BaseModel):
    age_bands: list[FilterValue]
    life_stages: list[FilterValue]
    interests: list[FilterValue]
    music_genres: list[FilterValue]
    aesthetics: list[FilterValue]
    moods: list[FilterValue]
