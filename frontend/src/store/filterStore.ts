import { create } from "zustand";

export type ClusterFilters = {
  mood_ids: number[];
  age_band_ids: number[];
  life_stage_ids: number[];
  interest_ids: number[];
  music_genre_ids: number[];
  aesthetic_ids: number[];
};

type FilterStore = ClusterFilters & {
  setFilters: (next: Partial<ClusterFilters>) => void;
  reset: () => void;
  onboardingDefaults: ClusterFilters | null;
  setOnboardingDefaults: (defaults: ClusterFilters | null) => void;
};

const EMPTY: ClusterFilters = {
  mood_ids: [],
  age_band_ids: [],
  life_stage_ids: [],
  interest_ids: [],
  music_genre_ids: [],
  aesthetic_ids: [],
};

export const useFilterStore = create<FilterStore>((set) => ({
  ...EMPTY,
  onboardingDefaults: null,
  setFilters: (next) => set((s) => ({ ...s, ...next })),
  reset: () => set(EMPTY),
  setOnboardingDefaults: (defaults) => set({ onboardingDefaults: defaults }),
}));
