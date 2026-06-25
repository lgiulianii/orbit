# Orbit API Reference (MVP)

Base path: `/api/v1`

## Device
- `POST /devices`
- `GET /devices/{device_id}`
- `PUT /devices/{device_id}/onboarding`

## Tracking
- `POST /tracking/sessions/start`
- `POST /tracking/sessions/{session_id}/stop`
- `POST /tracking/sessions/{session_id}/points:batch`

## Map
- `POST /map/clusters`

Rules:
- Server-side aggregation only.
- Cluster visible only if at least 10 distinct devices.
- Default window is last 60 minutes.

## Filters
- `GET /filters`

OpenAPI UI:
- `GET /docs`
