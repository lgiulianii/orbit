import { useEffect, useState } from "react";

import { apiRequest } from "../api/client";

export type FilterValue = { id: number; code: string; label: string };

export type FiltersResponse = {
  age_bands: FilterValue[];
  life_stages: FilterValue[];
  interests: FilterValue[];
  music_genres: FilterValue[];
  aesthetics: FilterValue[];
  moods: FilterValue[];
};

const EMPTY: FiltersResponse = {
  age_bands: [],
  life_stages: [],
  interests: [],
  music_genres: [],
  aesthetics: [],
  moods: [],
};

let cache: FiltersResponse | null = null;
let inflight: Promise<FiltersResponse> | null = null;

async function fetchFilters(): Promise<FiltersResponse> {
  if (cache) return cache;
  if (!inflight) {
    inflight = apiRequest<FiltersResponse>("/filters").then((data) => {
      cache = data;
      inflight = null;
      return data;
    });
  }
  return inflight;
}

export function useFilters() {
  const [data, setData] = useState<FiltersResponse>(cache ?? EMPTY);
  const [loading, setLoading] = useState<boolean>(!cache);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (cache) return;
    let cancelled = false;
    fetchFilters()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((e) => {
        if (!cancelled) setError(e as Error);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return { data, loading, error };
}
