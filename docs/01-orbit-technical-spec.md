# Orbit MVP - Complete Technical Specification (Spec-Driven Development)

Date: 2026-06-25
Status: Approved for implementation
Owner: Architecture + Full-stack

## 1. Requirement Analysis

### 1.1 Product goals
- Orbit is a device-centric, anonymous, location-based social signal map.
- Users do not register and do not have accounts.
- Every app install creates one device identity.
- Devices contribute GPS traces grouped into tracking sessions.
- The app visualizes aggregated crowd movement as map clusters.
- Reciprocity model: user must actively track to unlock full map.

### 1.2 Mandatory user flow
1. App launch -> splash.
2. If no local device identity: create device.
3. If onboarding incomplete: show onboarding questionnaire.
4. Open map in locked/blurred state.
5. Show required mood + explicit consent modal.
6. After consent/start:
   - map unlocks,
   - tracking session starts,
   - periodic GPS upload starts.
7. Tracking stops when:
   - user explicitly stops,
   - app closes/terminates/background stop policy triggers.
8. Re-open app:
   - mood must be selected again,
   - tracking must be started again.

### 1.3 Core functional requirements
- Relational onboarding storage with normalized lookup tables.
- Filterable by all onboarding attributes + mood.
- GeoData table supports viewport + clustering + aggregation.
- Server-side cluster generation with zoom-level dependency.
- Cluster visibility threshold: at least 10 distinct devices nearby.
- Separate backend/frontend/infrastructure/docs/seed-data structure.
- Dockerized backend + Postgres/PostGIS.
- WSL + Expo Go iPhone development setup documented.
- Seed around Porto Heli with realistic movement distributions.

### 1.4 Non-functional requirements
- Privacy by design (anonymous, no PII).
- Performance: low-latency viewport cluster queries.
- Scalability: architecture should evolve to tile-based/H3 strategy.
- Operability: local setup with Docker Compose.

---

## 2. Confirmed Product Decisions

The following decisions are approved and now treated as fixed implementation rules:

1. Age buckets
- Use mockup-defined age bands.

2. Onboarding selection cardinality
- Music: multi-select.
- Aesthetic: multi-select.

3. Locked map behavior
- Map remains fully locked until tracking starts.
- Preview mode is removed from MVP.

4. Tracking stop policy
- Strict immediate stop when app is closed, terminated, or backgrounded.

5. Cluster time window
- Default window is 1 hour.

6. Raw GPS retention
- Retain raw geo points for 6 hours.

7. Consent copy
- Use placeholder legal/consent text in MVP.

8. Seed determinism
- Seed generation must be deterministic with fixed random seed support.

---

## 3. System Architecture

### 3.1 Repository structure

```text
/backend
  /app
    /api
    /core
    /db
    /models
    /schemas
    /services
  /alembic
  /tests
/frontend
  /src
    /screens
    /components
    /navigation
    /store
    /api
    /hooks
/infrastructure
  docker-compose.yml
  backend.Dockerfile
  .env.example
/docs
/seed-data
  /generator
  /sql
  /scripts
```

### 3.2 Backend architecture
- FastAPI app with modular routers:
  - device,
  - onboarding,
  - tracking,
  - map,
  - filters.
- SQLAlchemy 2.x ORM models + Alembic migrations.
- Postgres 16 + PostGIS extension.
- Geo column as `geography(Point, 4326)` for accurate distance operations.
- Service layer for clustering/filtering logic.

### 3.3 Frontend architecture
- Expo + React Native + TypeScript.
- State:
  - React Query for server state,
  - Zustand for local app/session UI state.
- Secure persistence:
  - device ID and onboarding state in Expo SecureStore,
  - non-sensitive UI preferences in AsyncStorage if needed.
- Location:
  - Expo Location permission + watchPosition.
- Map:
  - React Native Maps + cluster overlay markers.

### 3.4 Data flow
1. First run -> `POST /devices` returns server device record.
2. Onboarding submission -> `PUT /devices/{id}/onboarding`.
3. Mood selection + consent -> `POST /tracking/sessions/start`.
4. GPS capture -> buffered client queue.
5. Batch upload -> `POST /tracking/sessions/{id}/points:batch`.
6. Map viewport change/filter change -> `GET /map/clusters?...`.

### 3.5 Scalability strategy for clustering
MVP recommendation:
- PostGIS server-side clustering via `ST_SnapToGrid` or `ST_ClusterDBSCAN` with dynamic radius based on zoom.
- Return centroids + distinct-device counts.
- Enforce `HAVING COUNT(DISTINCT device_id) >= 10`.

Alternatives:
1. H3
- Pros: deterministic hex indexing, easy aggregation at multiple resolutions.
- Cons: extra dependency and migration of query semantics.
- Best for: high-scale, pre-aggregation pipelines.

2. Geohash
- Pros: simple string prefix aggregation.
- Cons: rectangular artifacts, awkward edge behavior.
- Best for: simple cache keys.

3. PostGIS native clustering
- Pros: fastest MVP path, no extra infra.
- Cons: CPU-heavy at high volume unless tiled/cached.

4. Vector tiles
- Pros: internet-scale performance and map-native rendering.
- Cons: higher complexity and tile server concerns.

Recommendation:
- MVP: PostGIS native clustering with materialized/cache layer.
- Phase 2: migrate to H3 pre-aggregation + optional vector tiles.

---

## 4. Database Design

### 4.1 ERD (logical)

```mermaid
erDiagram
  devices ||--o{ tracking_sessions : has
  devices ||--o{ geo_data : emits
  devices ||--|| device_onboarding : has

  age_groups ||--o{ device_onboarding : selected
  life_stages ||--o{ device_onboarding : selected

  device_onboarding ||--o{ device_onboarding_interests : includes
  interests ||--o{ device_onboarding_interests : tagged

  device_onboarding ||--o{ device_onboarding_music : includes
  music_genres ||--o{ device_onboarding_music : tagged

  device_onboarding ||--o{ device_onboarding_aesthetics : includes
  aesthetics ||--o{ device_onboarding_aesthetics : tagged

  moods ||--o{ tracking_sessions : chosen

  devices {
    uuid id PK
    string installation_id_hash
    timestamptz created_at
    timestamptz updated_at
    boolean is_active
  }

  device_onboarding {
    uuid device_id PK,FK
    int age_group_id FK
    int life_stage_id FK
    timestamptz completed_at
  }

  tracking_sessions {
    uuid id PK
    uuid device_id FK
    int mood_id FK
    timestamptz started_at
    timestamptz ended_at
    string stop_reason
    boolean consent_tracking
    string consent_version
  }

  geo_data {
    bigserial id PK
    uuid device_id FK
    uuid tracking_session_id FK
    geography_point point
    timestamptz recorded_at
    float accuracy_m
    float speed_mps
    float heading_deg
    string source
  }
```

### 4.2 Lookup/reference tables
- `age_groups` (seeded fixed list).
- `life_stages`.
- `interests`.
- `music_genres`.
- `aesthetics`.
- `moods`.

### 4.3 Core transactional tables
- `devices`.
- `device_onboarding` (1:1 with device).
- Join tables for many-to-many attributes:
  - `device_onboarding_interests` (max 2 enforced by app + DB trigger/check function).
  - `device_onboarding_music`.
  - `device_onboarding_aesthetics`.
- `tracking_sessions`.
- `geo_data`.

### 4.4 Index strategy
- `geo_data`:
  - GiST index on `point`.
  - B-tree on `(recorded_at DESC)`.
  - B-tree on `(tracking_session_id, recorded_at)`.
- `tracking_sessions`:
  - `(device_id, started_at DESC)`.
  - partial index for active sessions `ended_at IS NULL`.
- join tables indexed by foreign keys.

### 4.5 PostGIS query primitives
- Viewport filter: `point && ST_MakeEnvelope(...)::geography` equivalent via geometry cast.
- Radius filter: `ST_DWithin(point, ST_SetSRID(ST_MakePoint(lon,lat),4326)::geography, meters)`.
- Clustering: zoom-based grid snap or DBSCAN.

---

## 5. API Specification (REST)

Base URL: `/api/v1`
Auth: none (device identifier acts as resource key, no user auth).

### 5.1 Device endpoints

1. `POST /devices`
- Creates a new device.
- Request:
```json
{
  "client_installation_id": "uuid",
  "platform": "ios",
  "app_version": "1.0.0"
}
```
- Response 201:
```json
{
  "device_id": "uuid",
  "created_at": "ISO8601"
}
```

2. `GET /devices/{device_id}`
- Returns device + onboarding summary + latest tracking status.

3. `PUT /devices/{device_id}/onboarding`
- Upserts onboarding profile.
- Request:
```json
{
  "age_group_id": 1,
  "life_stage_id": 2,
  "interest_ids": [1,2],
  "music_genre_ids": [1,3],
  "aesthetic_ids": [2,5]
}
```
- Rules: `interest_ids` max 2.

### 5.2 Tracking endpoints

1. `POST /tracking/sessions/start`
- Starts tracking session with required mood and consent.
- Request:
```json
{
  "device_id": "uuid",
  "mood_id": 3,
  "consent_tracking": true,
  "consent_version": "2026-06-25"
}
```
- Response 201:
```json
{
  "tracking_session_id": "uuid",
  "started_at": "ISO8601"
}
```

2. `POST /tracking/sessions/{session_id}/stop`
- Stops active tracking session.
- Request:
```json
{
  "stop_reason": "user_stop|app_closed|app_terminated|background"
}
```

3. `POST /tracking/sessions/{session_id}/points:batch`
- Uploads GPS points in bulk.
- Request:
```json
{
  "device_id": "uuid",
  "points": [
    {
      "latitude": 37.3279,
      "longitude": 23.1438,
      "timestamp": "ISO8601",
      "accuracy_m": 12.3,
      "speed_mps": 1.2,
      "heading_deg": 145.0,
      "source": "gps"
    }
  ]
}
```
- Validation: max batch size 200.

### 5.3 Map endpoints

1. `GET /map/clusters`
- Query params:
  - `bbox=minLon,minLat,maxLon,maxLat`
  - `zoom`
  - `from_ts` (optional)
  - `to_ts` (optional)
  - filter ids: interests, moods, age groups, life stages, music genres, aesthetics
- Response:
```json
{
  "clusters": [
    {
      "cluster_id": "derived",
      "latitude": 37.3281,
      "longitude": 23.1442,
      "device_count": 24,
      "activity_score": 0.78,
      "dominant_mood_id": 4
    }
  ]
}
```
- Rule: only clusters with `device_count >= 10`.

2. `GET /map/clusters/filtered`
- Same as above; can be alias or dedicated endpoint depending on API style.
- Recommendation: single `/map/clusters` endpoint with optional filters.

### 5.4 Filters endpoint

1. `GET /filters`
- Returns all lookup values for building filter UI.

OpenAPI
- FastAPI autogenerated `/openapi.json`, `/docs`, `/redoc`.
- Add response examples and schema descriptions.

---

## 6. Frontend Screen Specifications

Source of truth: mockup flow and visuals in current prototype, reinterpreted in native components.

### 6.1 Splash Screen
- Minimal loading state while local secure state initializes.
- Route decision:
  - no device/onboarding -> onboarding,
  - onboarded + no active tracking -> mood/consent gate,
  - active tracking -> map.

### 6.2 Onboarding Screen
- Fields:
  - Age (single required)
  - Life Stage (single required)
  - Interests (max 2)
  - Music (multi)
  - Aesthetic (multi)
- Primary CTA: continue.
- Optional skip policy requires business confirmation.

### 6.3 Mood Selection + Consent Modal
- Must select exactly one mood.
- Must affirm explicit consent checkbox/action.
- Start tracking button disabled until both valid.
- Optional preview mode (locked data) to mirror mockup behavior.

### 6.4 Main Map Screen
- Full-screen map.
- Top horizontal filter chips.
- Filter button opens modal.
- Cluster blobs sized by density.
- Dynamic cluster refresh on viewport/zoom changes.
- Tracking state dock at bottom:
  - active: indicates tracking + stop control,
  - inactive: locked/blurred overlay with restart CTA.

### 6.5 Filter Modal
- Filter groups:
  - Interests, Mood, Age, Life Stage, Music, Aesthetic.
- Default preselection from onboarding profile.
- Apply triggers refetch cluster query.

### 6.6 Tracking State UI
- Active state:
  - visible indicator (live pulse),
  - explicit stop control.
- Inactive state:
  - map blurred/locked,
  - prompt to reselect mood and restart tracking.

---

## 7. Infrastructure and Environment

### 7.1 Docker Compose services
- `db` (postgis/postgis image).
- `backend` (FastAPI + Uvicorn).
- optional `adminer` or `pgadmin` for local inspection.

### 7.2 Environment variables
Backend (`backend/.env`):
- `DATABASE_URL`
- `APP_ENV`
- `API_HOST`
- `API_PORT`
- `CORS_ORIGINS`
- `CLUSTER_MIN_DEVICES=10`
- `CLUSTER_TIME_WINDOW_HOURS=24`

Frontend (`frontend/.env`):
- `EXPO_PUBLIC_API_BASE_URL`
- `EXPO_PUBLIC_MAP_REGION_DEFAULT_LAT`
- `EXPO_PUBLIC_MAP_REGION_DEFAULT_LON`

### 7.3 WSL + Docker + Expo Go networking guide

Required target:
- Backend runs in WSL.
- DB runs in Docker.
- Expo dev server runs in WSL.
- iPhone with Expo Go can access Metro and API over LAN.

Recommendations:
1. Backend binding
- Run FastAPI on `0.0.0.0:8000` inside WSL.

2. Expo binding
- Run `npx expo start --host lan` in WSL.

3. WSL networking
- Ensure Windows firewall allows inbound to Metro (19000/19001/8081) and API (8000).
- iPhone and PC must be on same Wi-Fi subnet.
- If WSL2 NAT prevents direct access, use Windows portproxy:
  - `netsh interface portproxy add v4tov4 listenport=8000 listenaddress=0.0.0.0 connectport=8000 connectaddress=<wsl_ip>`
- Prefer mirrored networking mode if available in current WSL release.

4. API URL for Expo Go
- Set `EXPO_PUBLIC_API_BASE_URL=http://<windows_lan_ip>:8000/api/v1`.

5. iOS requirements
- iPhone with Expo Go installed.
- Local network permission granted to Expo Go.
- HTTPS not required for LAN dev, but recommended in staging/prod.

---

## 8. Seed Data Specification

### 8.1 Target dataset
- Approx 1,500 synthetic devices around Porto Heli (37.3279, 23.1438).
- Simulate realistic movement around:
  - Porto Heli center,
  - marina,
  - beaches,
  - nearby attractions.

### 8.2 Seed model
- Generate devices with onboarding distributions.
- Generate mood-weighted tracking sessions per device.
- Generate polyline-like movement traces with noise:
  - walking clusters,
  - nightlife hotspots,
  - daytime beach spread.

### 8.3 Seed deliverables
- Seed migration files for lookup/reference tables.
- Dedicated seed script to generate synthetic transactional data.
- Deterministic random seed support for reproducibility.

---

## 9. Privacy and GDPR Recommendations

1. Data minimization
- No names/emails/phone numbers/contacts.
- Device id random UUID, optionally salted hash for external exposure.

2. Consent management
- Store `consent_tracking`, `consent_version`, timestamp per session start.

3. Pseudonymization
- Keep installation identifiers hashed.
- Avoid storing exact long-term trajectories beyond retention window.

4. Retention and deletion
- Configurable retention policy (for example 30 days raw points).
- Aggregated/anonymized stats can persist longer.

5. K-anonymity threshold
- Enforce minimum 10 distinct devices before cluster visibility.

6. DPIA readiness
- Document processing purposes, legal basis, retention, safeguards.

7. User rights support (device-centric)
- Add endpoint for device data export/delete by local device token.

---

## 10. Implementation Plan and Milestones

### Milestone 0 - Spec sign-off
- Completed: product rules confirmed.
- Freeze API contracts and schema.

### Milestone 1 - Backend foundation
- FastAPI scaffold, config, health endpoint.
- SQLAlchemy models + Alembic baseline.
- PostGIS enabled and tested.

### Milestone 2 - Core domain APIs
- Device + onboarding endpoints.
- Tracking session lifecycle endpoints.
- Point batch ingestion.

### Milestone 3 - Map aggregation
- PostGIS cluster queries by viewport/zoom.
- Filtering joins across onboarding attributes.
- Performance indexes and EXPLAIN tuning.

### Milestone 4 - Frontend app (Expo)
- Navigation and global stores.
- Onboarding, mood gate, map, filters, tracking controls.
- React Query integration with backend.

### Milestone 5 - Seed and QA
- Synthetic generator and seed scripts.
- Seeded local environment validation.
- API contract tests + smoke tests.

### Milestone 6 - Docs and handoff
- Local dev guide.
- WSL + Expo Go guide.
- Deployment recommendations.

---

## 11. Deployment Recommendations

MVP deployment path:
1. Backend: containerized FastAPI on managed container service.
2. Database: managed PostgreSQL with PostGIS support.
3. Observability: structured logs + query metrics + error tracking.
4. Security:
- TLS everywhere,
- network ACLs,
- secrets manager.
5. Scale path:
- Introduce Redis cache for popular viewport/filter combinations.
- Move to H3 pre-aggregation and optional vector tile service when load increases.

---

## 12. Deliverables Mapping

This specification defines how to produce all requested outputs:
1. Architecture document -> this file + implementation diagrams.
2. ERD -> Section 4 (to be exported as diagram artifact).
3. Backend implementation -> Milestones 1-3.
4. Frontend implementation -> Milestone 4.
5. Docker configuration -> Section 7.
6. Alembic migrations -> Milestones 1-3.
7. Seed-data migrations -> Section 8.
8. Local development guide -> Section 7 expanded.
9. WSL + Expo Go setup guide -> Section 7.3 expanded.
10. API documentation -> Section 5 + OpenAPI.
11. Deployment recommendations -> Section 11.

## 13. Implementation Readiness

All blocking product decisions are confirmed. Implementation can proceed.
