import { useCallback, useEffect, useRef, useState } from "react";

import { apiRequest } from "../api/client";
import type { Region } from "./useClusters";

export type PointDto = {
  point_id: string;
  latitude: number;
  longitude: number;
  recorded_at: string;
};

type PointsResponse = { points: PointDto[] };

function regionToBbox(region: Region) {
  const halfLat = region.latitudeDelta / 2;
  const halfLon = region.longitudeDelta / 2;
  return {
    min_lat: region.latitude - halfLat,
    max_lat: region.latitude + halfLat,
    min_lon: region.longitude - halfLon,
    max_lon: region.longitude + halfLon,
  };
}

export function useRawPoints(region: Region | null, enabled: boolean, minutes = 60, limit = 1000) {
  const [points, setPoints] = useState<PointDto[]>([]);
  const [loading, setLoading] = useState(false);
  const regionRef = useRef(region);
  regionRef.current = region;

  const fetchPoints = useCallback(async () => {
    if (!enabled) return;
    const r = regionRef.current;
    if (!r) return;
    const body = { ...regionToBbox(r), minutes, limit };
    setLoading(true);
    try {
      const res = await apiRequest<PointsResponse>("/map/points", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setPoints(res.points ?? []);
    } catch (err) {
      console.warn("[orbit] points fetch failed", err);
    } finally {
      setLoading(false);
    }
  }, [enabled, minutes, limit]);

  useEffect(() => {
    if (!enabled) {
      setPoints([]);
      return;
    }
    fetchPoints();
  }, [enabled, region, fetchPoints]);

  return { points, loading, refresh: fetchPoints };
}
