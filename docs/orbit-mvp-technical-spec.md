# Orbit MVP Technical Specification (Spec-Driven Development)

Date: 2026-06-25
Status: Approved for Implementation

## 1. Requirement Analysis

### 1.1 Product Goals
Orbit is an anonymous, device-centric, location-based social signal map.

Core principles:
1. No accounts, no usernames, no social graph.
2. Device is the only identity.
3. User must explicitly start tracking each app open.
4. Mood selection is mandatory per tracking session.
5. Aggregated movement data is visible through clusters, not individual traces.
6. Filtering must be applied server-side to cluster queries.

### 1.2 In-Scope MVP Features
1. Device registration on first launch.
2. Onboarding questionnaire with normalized relational storage.
3. Mood selection modal before tracking starts.
4. Tracking session lifecycle (start, active, stop).
5. Upload GPS point batches during active session.
6. Server-side geospatial aggregation and zoom-dependent clusters.
7. Filtered cluster retrieval.
8. Seed data generation for Porto Heli area (~1,500 devices).
9. Docker-based local stack and WSL + Expo Go setup.

### 1.3 Out of Scope (MVP)
1. Accounts and authentication.
2. Messaging or social interactions.
3. Push notifications.
4. Background tracking after explicit app close/terminate.
5. Real-time websocket streaming (polling in MVP).

## 2. Reference UX and Mockup Alignment

Current visual and interaction source is the mockup app.

Observed mockup flow:
1. Splash route and state hydration.
2. Onboarding form.
3. Gate with mood selection and consent action.
4. Main map with filter modal and tracking control.
5. Cluster details screen.

Source files:
1. mockup route flow: src/routes/index.tsx, src/routes/onboarding.tsx, src/routes/gate.tsx, src/routes/map.tsx, src/routes/cluster.$id.tsx
2. map/filter behavior: src/components/MapCanvas.tsx, src/components/FilterSheet.tsx, src/components/SlideToStop.tsx
3. local state shape: src/lib/orbit-store.ts

Note:
1. Existing mockup map asset is Athens-based, while seed/location requirements are Porto Heli.
2. Expo implementation will mirror interaction flow and visual language from mockup.

## 3. Proposed System Architecture

## 3.1 Repository Layout
Top-level target structure:
1. backend
2. frontend
3. infrastructure
4. docs
5. seed-data
6. mockup (kept as design reference)

## 3.2 Backend Architecture
Stack:
1. FastAPI
2. SQLAlchemy 2.x (async)
3. Pydantic v2
4. Alembic migrations
5. PostgreSQL 16 + PostGIS

Backend modules:
1. app/main.py: FastAPI app wiring.
2. app/core: settings, logging, dependency injection.
3. app/db: session management, base models.
4. app/models: SQLAlchemy entities.
5. app/schemas: Pydantic request/response models.
6. app/api/v1: routers by bounded context.
7. app/services: business logic and query orchestration.
8. app/repositories: DB query layer.
9. app/geo: clustering/aggregation SQL helpers.
10. app/tests: unit/integration tests.

## 3.3 Frontend Architecture (Expo)
Stack:
1. Expo + React Native + TypeScript.
2. React Query for API state.
3. Zustand for session/UI local state.
4. React Native Maps for map rendering.
5. Expo Location for GPS collection.
6. Expo Secure Store for device key and local state.

Frontend modules:
1. src/app: navigation and screen routes.
2. src/screens: splash, onboarding, mood gate, map, filter modal.
3. src/components: map clusters, chips, modal components, tracking controls.
4. src/state: Zustand stores.
5. src/api: typed API client and hooks.
6. src/location: GPS permission and sampling service.
7. src/storage: secure/local persistence abstraction.

## 3.4 Data Flow
1. First launch:
1. Create local installation UUID.
2. POST /devices to register device server-side.
3. Show onboarding.
4. Save onboarding server-side.
2. App open:
1. Load local device context.
2. Require mood selection.
3. POST tracking/sessions/start.
4. Begin GPS collector.
5. Batch upload points periodically.
3. Map refresh loop:
1. Send viewport + zoom + filters.
2. Server returns clusters with min unique devices threshold.
3. Render clusters on map.
4. Stop flow:
1. User explicit stop OR app transition requiring stop.
2. POST tracking/sessions/stop.
3. Cease point upload and local tracking state.

## 4. Database Schema Specification

## 4.1 Design Principles
1. Device-centric primary model.
2. Normalized lookup tables for filter dimensions.
3. Many-to-many bridges for multi-select attributes.
4. Time-series optimized geo point table with PostGIS indexes.
5. Session-level mood and tracking lifecycle.

## 4.2 Core Tables

1. devices
1. id (uuid, pk)
2. installation_id (uuid, unique, indexed)
3. platform (enum: ios, android)
4. app_version (text)
5. created_at (timestamptz)
6. onboarding_completed_at (timestamptz null)
7. last_seen_at (timestamptz)
8. is_active (bool default true)

2. onboarding_profiles
1. id (uuid, pk)
2. device_id (uuid, fk devices.id, unique)
3. age_band_id (int, fk age_bands.id)
4. life_stage_id (int, fk life_stages.id)
5. aesthetic_id (int, fk aesthetics.id)
6. created_at (timestamptz)
7. updated_at (timestamptz)

3. age_bands
1. id (smallint, pk)
2. code (text unique)
3. label (text)

4. life_stages
1. id (smallint, pk)
2. code (text unique)
3. label (text)

5. interests
1. id (smallint, pk)
2. code (text unique)
3. label (text)

6. music_genres
1. id (smallint, pk)
2. code (text unique)
3. label (text)

7. aesthetics
1. id (smallint, pk)
2. code (text unique)
3. label (text)

8. moods
1. id (smallint, pk)
2. code (text unique)
3. label (text)

9. onboarding_profile_interests
1. profile_id (uuid, fk onboarding_profiles.id)
2. interest_id (smallint, fk interests.id)
3. pk (profile_id, interest_id)
4. constraint max 2 per profile (enforced application + DB trigger/check strategy)

10. onboarding_profile_music
1. profile_id (uuid, fk onboarding_profiles.id)
2. music_genre_id (smallint, fk music_genres.id)
3. pk (profile_id, music_genre_id)

11. tracking_sessions
1. id (uuid, pk)
2. device_id (uuid, fk devices.id, indexed)
3. mood_id (smallint, fk moods.id, indexed)
4. started_at (timestamptz, indexed)
5. stopped_at (timestamptz null, indexed)
6. stop_reason (enum: explicit_stop, app_closed, app_terminated, app_background_timeout, system)
7. consent_version (text)
8. is_active (bool generated or maintained)

12. geo_points
1. id (bigserial, pk)
2. session_id (uuid, fk tracking_sessions.id, indexed)
3. device_id (uuid, fk devices.id, indexed)
4. recorded_at (timestamptz, indexed)
5. latitude (double precision)
6. longitude (double precision)
7. geom (geometry(Point, 4326), indexed GiST)
8. accuracy_m (real null)
9. speed_m_s (real null)
10. heading_deg (real null)
11. altitude_m (real null)
12. source (enum: gps, fused, network)

13. optional performance table for future
1. cluster_cache_tiles
2. pre-aggregated bucket rows for hot regions/time windows

## 4.3 Constraints and Indexes
1. Unique: devices.installation_id.
2. Unique: onboarding_profiles.device_id.
3. Index: geo_points using GiST(geom).
4. Composite index: geo_points(recorded_at, device_id).
5. Composite index: tracking_sessions(device_id, started_at desc).
6. Partial index: tracking_sessions where stopped_at is null.

## 4.4 ERD (Textual)
1. Device 1:1 OnboardingProfile.
2. OnboardingProfile M:N Interest.
3. OnboardingProfile M:N MusicGenre.
4. OnboardingProfile N:1 AgeBand.
5. OnboardingProfile N:1 LifeStage.
6. OnboardingProfile N:1 Aesthetic.
7. Device 1:N TrackingSession.
8. TrackingSession N:1 Mood.
9. TrackingSession 1:N GeoPoint.
10. Device 1:N GeoPoint (denormalized direct FK for query optimization).

## 5. Geospatial Aggregation and Clustering Strategy

## 5.1 Requirement Mapping
1. Zoom-dependent clusters.
2. Dynamic update on viewport changes.
3. Show cluster only when at least 10 unique devices are nearby.
4. Server-side aggregation.

## 5.2 Option Comparison
1. H3:
1. Strong hierarchical indexing and scale-out.
2. Good for backend pre-aggregation and tile APIs.
3. Requires additional logic for hex-to-visual adaptation.
2. Geohash:
1. Simpler bucketing.
2. Less uniform cell area and weaker spatial behavior at latitude changes.
3. PostGIS native clustering:
1. Uses ST_ClusterDBSCAN or ST_SnapToGrid and viewport filters.
2. Fast to ship for MVP with proper indexes.
3. Harder to scale globally without caching strategy.
4. Vector tiles:
1. Best for high scale rendering and bandwidth control.
2. Higher initial complexity and tile pipeline overhead.

## 5.3 Recommendation
MVP recommendation:
1. PostGIS viewport query + zoom-based grid aggregation using ST_SnapToGrid.
2. Count distinct devices per grid bucket.
3. Enforce HAVING COUNT(DISTINCT device_id) >= 10.
4. Return centroid, count, and dominant mood metadata.

Scale path:
1. Add Redis cache by viewport tile key + filter hash + time window.
2. Introduce H3 index column in geo_points or materialized aggregate table.
3. Transition map API to vector tiles for dense cities.

## 5.4 Query Pattern (Conceptual)
1. Filter points by recent time window and viewport polygon.
2. Join session and onboarding dimensions for filters.
3. Bucket by zoom-dependent grid size.
4. Aggregate unique device count.
5. Drop buckets below threshold 10.
6. Return limited result set with cluster center and stats.

## 6. REST API Specification (v1)

Base path: /api/v1

## 6.1 Device Endpoints
1. POST /devices
1. Purpose: register installation/device.
2. Request: installation_id, platform, app_version.
3. Response: device_id, created_at.
2. GET /devices/{device_id}
1. Purpose: retrieve device status and onboarding completion.
2. Response: device, onboarding summary.
3. PUT /devices/{device_id}/onboarding
1. Purpose: create/update onboarding profile.
2. Request: age_band, life_stage, interest_ids(max2), music_genre_ids, aesthetic_id.
3. Response: normalized profile payload.

## 6.2 Tracking Endpoints
1. POST /tracking/sessions/start
1. Request: device_id, mood_id, consent_version, started_at_client.
2. Response: session_id, started_at_server, active=true.
2. POST /tracking/sessions/{session_id}/stop
1. Request: stop_reason, stopped_at_client.
2. Response: session_id, stopped_at_server, active=false.
3. POST /tracking/sessions/{session_id}/points:batch
1. Request: list of points with timestamp, lat, lon, optional accuracy/speed.
2. Validation: max payload size and max points per batch.
3. Response: accepted_count, dropped_count, validation_errors.

## 6.3 Map Endpoints
1. POST /map/clusters
1. Request:
1. viewport bounding box
2. zoom level
3. filters: age, life_stage, interests, music, aesthetic, moods
4. optional time_window_minutes
2. Response:
1. cluster list with id, center lat/lon, device_count, dominant_mood, freshness
2. metadata with query window and threshold
2. POST /map/clusters/filtered
1. Same semantics as /map/clusters.
2. Can be omitted if /map/clusters already accepts filters.

## 6.4 Filter Endpoints
1. GET /filters
1. Returns all filter dimensions and labels.
2. Includes supported moods.

## 6.5 API Standards
1. OpenAPI auto-generated by FastAPI.
2. RFC3339 timestamps.
3. UUID identifiers.
4. Error schema: code, message, details.
5. Pagination optional for list endpoints.

## 7. Frontend Screen Specification

## 7.1 Splash Screen
1. Load stored installation_id.
2. Resolve device registration state.
3. Route to onboarding, mood gate, or map.

## 7.2 Onboarding Screen
1. Required single-select: age, life stage, aesthetic.
2. Multi-select: interests max 2, music optional or required per final decision.
3. Save to backend and local store.

## 7.3 Mood Selection Modal/Gate
1. Show before any tracking session start.
2. Exactly one mood required.
3. Show explicit consent statement.
4. Start tracking only after mood+consent.

## 7.4 Main Map Screen
1. Render map centered on current location.
2. Show clusters from backend API.
3. Poll/update on viewport or zoom changes.
4. Show tracking active state and stop action.

## 7.5 Filter Modal
1. Horizontal quick filter chips + full modal.
2. Defaults preselected from onboarding profile.
3. Apply filters to cluster API calls.

## 7.6 Tracking State UI
1. Active indicator when session running.
2. Explicit stop control.
3. On stop, map locks/blur or returns to gate depending approved UX.

## 8. Privacy and GDPR Recommendations

1. Use pseudonymous installation_id (UUIDv4), no direct identifiers.
2. Do not collect names, contacts, ad IDs, or IP in analytics tables.
3. Store only necessary telemetry for function and abuse prevention.
4. Minimize precision if needed for compliance (for example 5-10m snap at rest).
5. Add retention policy (for example 30-90 days raw points, longer aggregates).
6. Provide in-app consent text and privacy notice link.
7. Log legal basis and consent version per tracking session.
8. Implement right-to-erasure by installation_id token export/import.
9. Encrypt data in transit and at rest where available.
10. Restrict internal access and audit sensitive query paths.

## 9. Infrastructure and Local Development

## 9.1 Containers and Compose
Infrastructure folder will include:
1. docker-compose.yml
2. backend.Dockerfile
3. postgres init scripts enabling PostGIS
4. .env.example files for backend/frontend

Services:
1. db: postgis/postgis image.
2. backend: FastAPI app, hot reload in dev.
3. optional pgadmin for local inspection.

## 9.2 WSL + Docker + Expo Go Compatibility
Target setup:
1. Backend runs in WSL on 0.0.0.0:8000.
2. Postgres runs in Docker, exposed to WSL network.
3. Expo dev server runs in WSL on 0.0.0.0:8081.
4. iPhone on same LAN reaches WSL host via Windows host IP and port forwarding.

Networking guidance:
1. Backend CORS allow Expo origin and LAN dev origin.
2. Expo app uses env var API base URL pointing to reachable host IP.
3. Windows firewall allows inbound ports 8000 and 8081 as needed.
4. If WSL2 NAT blocks direct phone access, use one:
1. Expo tunnel mode.
2. netsh portproxy from Windows host to WSL IP.
3. mirrored networking mode if enabled.

iOS/Expo Go requirements:
1. iPhone and dev machine on same Wi-Fi when LAN mode.
2. Enable location permissions in Expo config and runtime prompts.
3. Use HTTPS only if iOS policies require specific network exceptions for production builds.

## 10. Seed Data Specification

Seed-data module components:
1. seed-data/generator for synthetic demographic and movement generation.
2. seed-data/sql for seed migrations.
3. backend CLI command for loading seed scenario.

Seed scenario requirements:
1. ~1,500 devices around Porto Heli (37.3279, 23.1438).
2. Weighted hotspots:
1. Porto Heli center.
2. Marina area.
3. beaches.
4. nearby attractions.
3. Realistic profile distributions across age/life-stage/interests/music/aesthetic.
4. Mood distributions by time-of-day.
5. Tracking sessions and traces with plausible path segments.

Generation approach:
1. Sample hotspot anchors with weighted probabilities.
2. Generate session start times across multiple days.
3. Produce random walk or waypoint transitions with noise and speed limits.
4. Emit points at configurable sampling intervals.

## 11. Implementation Plan and Milestones

Milestone 0: Approval
1. Confirm unresolved requirements in Section 12.
2. Freeze API and data contracts.

Milestone 1: Backend Foundation
1. Backend scaffolding and config.
2. SQLAlchemy models.
3. Initial Alembic migrations.
4. Filter lookup seed migration.

Milestone 2: Device and Onboarding APIs
1. Device endpoints.
2. Onboarding persistence and validation.
3. Integration tests.

Milestone 3: Tracking Pipeline
1. Session start/stop endpoints.
2. Point batch ingestion and validation.
3. Geospatial indexes and query benchmarks.

Milestone 4: Cluster API
1. Viewport + zoom aggregation query.
2. Filter joins and minimum-10-device threshold.
3. API performance checks with seed dataset.

Milestone 5: Expo Frontend MVP
1. Splash + onboarding + mood gate.
2. Map + filters + tracking state.
3. API integration with React Query and Zustand.

Milestone 6: Seed and QA
1. Seed scripts and migrations.
2. End-to-end local test script.
3. WSL + Expo Go verification guide.

Milestone 7: Documentation and Deployment Guidance
1. Architecture, ERD, API docs finalization.
2. Local dev and troubleshooting docs.
3. Deployment recommendations.

## 12. Confirmed Decisions

1. Use mockup-defined age bands.
2. Onboarding music and aesthetic are multi-select.
3. Map is fully locked until tracking starts (no preview mode).
4. Tracking uses strict immediate stop on close/terminate/background.
5. Cluster freshness default window is 60 minutes.
6. Raw GPS data retention is 6 hours.
7. Consent/legal text will use placeholder copy for MVP.
8. Seed data generation is deterministic with fixed seed support.

## 13. Deployment Recommendations (Initial)

1. Containerize backend and DB for local and staging.
2. Use managed Postgres with PostGIS in production.
3. Add pgBouncer when write volume grows.
4. Add Redis for cluster query caching.
5. Use asynchronous worker queue for heavy pre-aggregation jobs.
6. Introduce vector tile service only after cluster API bottlenecks are observed.

---
This document is the implementation contract. Coding is approved to proceed.
