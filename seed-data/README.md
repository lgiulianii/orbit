# Seed Data Module

This module generates and loads deterministic synthetic data for Porto Heli.

## Generate dataset (~1,500 devices)

```bash
python seed-data/generator/generate_porto_heli.py --devices 1500 --seed 20260625
```

Output:
- `seed-data/sql/porto_heli_seed.json`

## Load into database

```bash
python seed-data/scripts/load_seed.py --dsn postgresql://orbit:orbit@localhost:5432/orbit --path seed-data/sql/porto_heli_seed.json
```

## Dedicated seed migration

- `seed-data/sql/001_seed_scenario_porto_heli.sql`
