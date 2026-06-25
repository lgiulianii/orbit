# Orbit Local Development Guide

## Prerequisites
- Python 3.12+
- Node 20+
- Docker + Docker Compose
- WSL2 environment

## 1. Start database and backend container

```bash
cd infrastructure
docker compose up -d db backend
```

## 2. Backend setup (native WSL alternative)

```bash
cd backend
cp .env.example .env
pip install -r requirements.txt
alembic upgrade head
python scripts/run.py
```

API:
- Health: `http://localhost:8000/health`
- OpenAPI: `http://localhost:8000/docs`

## 3. Frontend setup

```bash
cd frontend
cp .env.example .env
npm install
npm run start
```

## 4. Seed data

```bash
python seed-data/generator/generate_porto_heli.py --devices 1500 --seed 20260625
python seed-data/scripts/load_seed.py --dsn postgresql://orbit:orbit@localhost:5432/orbit --path seed-data/sql/porto_heli_seed.json
```

## Environment defaults
- Cluster window: 60 minutes.
- Minimum cluster devices: 10.
- Raw geo retention: 6 hours.
