"""seed lookup tables

Revision ID: 20260625_0002
Revises: 20260625_0001
Create Date: 2026-06-25
"""

from alembic import op

revision = "20260625_0002"
down_revision = "20260625_0001"
branch_labels = None
depends_on = None


AGE_BANDS = [
    (1, "18_22", "18-22"),
    (2, "23_27", "23-27"),
    (3, "28_34", "28-34"),
    (4, "35_44", "35-44"),
    (5, "45_plus", "45+"),
]

LIFE_STAGES = [
    (1, "student", "student"),
    (2, "young_pro", "young pro"),
    (3, "settled", "settled"),
    (4, "visiting", "visiting"),
]

INTERESTS = [
    (1, "street_food_local_cuisine", "Street food & local cuisine"),
    (2, "craft_coffee_specialty_drinks", "Craft coffee & specialty drinks"),
    (3, "cooking_food_markets", "Cooking & food markets"),
    (4, "live_music_concerts", "Live music & concerts"),
    (5, "art_galleries_design", "Art galleries & design"),
    (6, "cinema", "Cinema"),
    (7, "books", "Books"),
    (8, "photography", "Photography"),
    (9, "festivals_events", "Festivals & events"),
    (10, "fitness_gym", "Fitness & gym"),
    (11, "outdoor_hiking_nature", "Outdoor hiking & nature"),
    (12, "wellness", "Wellness"),
    (13, "cycling_running", "Cycling & running"),
    (14, "gaming", "Gaming"),
    (15, "tech", "Tech"),
    (16, "sustainability_conscious_living", "Sustainability & conscious living"),
    (17, "spirituality_mindfulness", "Spirituality & mindfulness"),
    (18, "thrifting_vintage_fashion", "Thrifting & vintage fashion"),
]

MUSIC_GENRES = [
    (1, "hiphop_rnb", "Hip-hop & R&B"),
    (2, "pop", "Pop"),
    (3, "electronic", "Electronic"),
    (4, "rock_alternative", "Rock & Alternative"),
    (5, "latin", "Latin"),
    (6, "afrobeats_global", "Afrobeats & Global"),
    (7, "folk_singersongwriter", "Folk & Singer-Songwriter"),
    (8, "classical_jazz", "Classical & Jazz"),
]

AESTHETICS = [
    (1, "elegant", "Elegant"),
    (2, "hipster", "Hipster"),
    (3, "bohemian", "Bohemian"),
    (4, "skater", "Skater"),
    (5, "raver_club_kid", "Raver / Club Kid"),
    (6, "surfer_outdoorsy", "Surfer / Outdoorsy"),
    (7, "goth_alt", "Goth / Alt"),
    (8, "gamer_tech", "Gamer / Tech"),
    (9, "hiphop", "Hip-hop"),
    (10, "preppy_clean_cut", "Preppy / Clean Cut"),
    (11, "otaku", "Otaku"),
]

MOODS = [
    (1, "exploring_city", "Exploring the City"),
    (2, "outdoor_activities", "Outdoor Activities"),
    (3, "chill_recharge", "Chill and Recharge"),
    (4, "nightlife", "Nightlife"),
    (5, "social_gatherings", "Social Gatherings"),
    (6, "food_drinks_mission", "Food and Drinks Mission"),
    (7, "culture_arts", "Culture and Arts"),
]


def _seed(table: str, rows: list[tuple[int, str, str]]) -> None:
    values = ",".join([f"({r[0]}, '{r[1]}', '{r[2].replace("'", "''")}')" for r in rows])
    op.execute(f"INSERT INTO {table} (id, code, label) VALUES {values} ON CONFLICT (id) DO NOTHING")



def upgrade() -> None:
    _seed("age_bands", AGE_BANDS)
    _seed("life_stages", LIFE_STAGES)
    _seed("interests", INTERESTS)
    _seed("music_genres", MUSIC_GENRES)
    _seed("aesthetics", AESTHETICS)
    _seed("moods", MOODS)



def downgrade() -> None:
    op.execute("DELETE FROM moods")
    op.execute("DELETE FROM aesthetics")
    op.execute("DELETE FROM music_genres")
    op.execute("DELETE FROM interests")
    op.execute("DELETE FROM life_stages")
    op.execute("DELETE FROM age_bands")
