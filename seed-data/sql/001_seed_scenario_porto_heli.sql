-- Dedicated seed migration entrypoint for Porto Heli synthetic scenario.
-- This script is intentionally lightweight and delegates bulk insert to JSON-based loader.

INSERT INTO moods (id, code, label)
VALUES (99, 'seed_scenario_marker', 'Seed Scenario Marker')
ON CONFLICT (id) DO NOTHING;
