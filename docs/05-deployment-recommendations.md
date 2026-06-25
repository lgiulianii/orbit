# Orbit Deployment Recommendations

## MVP
1. Deploy FastAPI as containerized service.
2. Use managed PostgreSQL with PostGIS.
3. Enable automated backups and point-in-time recovery.
4. Add API gateway rate limits for ingestion endpoints.

## Scale-up path
1. Add Redis cache for cluster query responses by viewport+filters+zoom.
2. Introduce H3 pre-aggregation table for high-density geographies.
3. Migrate cluster API to vector tiles when map payloads increase.

## Security and privacy
1. Enforce TLS for all traffic.
2. Keep no PII in telemetry payloads.
3. Auto-delete raw points older than 6 hours.
4. Keep consent versioning in session records.
