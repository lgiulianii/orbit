import { useCallback, useEffect, useRef, useState } from "react";

import { apiRequest } from "../api/client";
import { useFilterStore, type ClusterFilters } from "../store/filterStore";

export type ClusterDto = {
  cluster_id: string;
  latitude: number;
  longitude: number;
  device_count: number;
};

export type Region = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};

type ClustersResponse = { clusters: ClusterDto[] };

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

function approxZoom(region: Region) {
  const z = Math.round(Math.log2(360 / Math.max(region.longitudeDelta, 0.0001)));
  return Math.max(1, Math.min(20, z));
}

export function useClusters(region: Region | null) {
  const mood_ids = useFilterStore((s) => s.mood_ids);
  const age_band_ids = useFilterStore((s) => s.age_band_ids);
  const life_stage_ids = useFilterStore((s) => s.life_stage_ids);
  const interest_ids = useFilterStore((s) => s.interest_ids);
  const music_genre_ids = useFilterStore((s) => s.music_genre_ids);
  const aesthetic_ids = useFilterStore((s) => s.aesthetic_ids);
  const [clusters, setClusters] = useState<ClusterDto[]>([]);
  const [loading, setLoading] = useState(false);
  const lastFiltersKey = useRef<string>("");
  const latestRequestId = useRef(0);

  const filtersKey = JSON.stringify({
    mood_ids,
    age_band_ids,
    life_stage_ids,
    interest_ids,
    music_genre_ids,
    aesthetic_ids,
  });

  const fetchClusters = useCallback(async () => {
    if (!region) return;
    const requestId = ++latestRequestId.current;
    const bbox = regionToBbox(region);
    const zoom = approxZoom(region);
    const body: ClusterFilters & typeof bbox & { zoom: number } = {
      ...bbox,
      zoom,
      mood_ids,
      age_band_ids,
      life_stage_ids,
      interest_ids,
      music_genre_ids,
      aesthetic_ids,
    };
    setLoading(true);
    try {
      const res = await apiRequest<ClustersResponse>("/map/clusters", {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (requestId === latestRequestId.current) {
        setClusters(res.clusters ?? []);
      }
    } catch (err) {
      if (requestId === latestRequestId.current) {
        console.warn("[orbit] clusters fetch failed", err);
      }
    } finally {
      if (requestId === latestRequestId.current) {
        setLoading(false);
      }
    }
  }, [region, filtersKey]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!region) return;
    if (lastFiltersKey.current !== filtersKey) {
      lastFiltersKey.current = filtersKey;
    }
    fetchClusters();
  }, [fetchClusters, filtersKey, region]);

  return { clusters, loading, refresh: fetchClusters };
}
