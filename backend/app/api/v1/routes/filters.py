from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_db
from app.models.models import Aesthetic, AgeBand, Interest, LifeStage, Mood, MusicGenre
from app.schemas.filters import FilterValue, FiltersResponse

router = APIRouter()


async def _values(db: AsyncSession, model) -> list[FilterValue]:
    rows = (await db.execute(select(model).order_by(model.id))).scalars().all()
    return [FilterValue(id=r.id, code=r.code, label=r.label) for r in rows]


@router.get("", response_model=FiltersResponse)
async def list_filters(db: AsyncSession = Depends(get_db)) -> FiltersResponse:
    return FiltersResponse(
        age_bands=await _values(db, AgeBand),
        life_stages=await _values(db, LifeStage),
        interests=await _values(db, Interest),
        music_genres=await _values(db, MusicGenre),
        aesthetics=await _values(db, Aesthetic),
        moods=await _values(db, Mood),
    )
