import type { Mood } from "./orbit-mock";

export type VibeProfile = {
  age: string;
  stage: string;
  music: string[];
  vibe: string[];
};

export type OrbitFilters = {
  moods: Mood[];
  music: string[];
  vibe: string[];
};

export type OrbitState = {
  profile: VibeProfile | null;
  releasing: boolean;
  releasedAt: number | null;
  mode: "socialise" | "avoid";
  todayMood: Mood | null;
  filters: OrbitFilters | null;
};

const KEY = "orbit:state:v1";

const DEFAULT: OrbitState = {
  profile: null,
  releasing: false,
  releasedAt: null,
  mode: "socialise",
  todayMood: null,
  filters: null,
};

export function loadState(): OrbitState {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    return { ...DEFAULT, ...JSON.parse(raw) };
  } catch {
    return DEFAULT;
  }
}

export function saveState(s: OrbitState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(s));
}

export function patchState(p: Partial<OrbitState>) {
  const s = { ...loadState(), ...p };
  saveState(s);
  return s;
}
