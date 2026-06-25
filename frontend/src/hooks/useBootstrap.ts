import * as SecureStore from "expo-secure-store";

import { apiRequest } from "../api/client";
import { useAppStore } from "../store/appStore";
import { useFilterStore } from "../store/filterStore";

const INSTALLATION_KEY = "orbit_installation_id";
const DEVICE_ID_KEY = "orbit_device_id";
const ONBOARDING_KEY = "orbit_onboarding_done";

export type OnboardingPayload = {
  device_id: string;
  age_band_id: number;
  life_stage_id: number;
  interest_ids: number[];
  music_genre_ids: number[];
  aesthetic_ids: number[];
};

function uuidv4(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

// Loads the device's onboarding selections into `onboardingDefaults` so the
// FilterModal's "Clear all" button can restore them. The active filters are
// intentionally left empty — nothing is sent to /map/clusters until the user
// explicitly applies a selection.
async function loadOnboardingDefaults(deviceId: string) {
  try {
    const onboarding = await apiRequest<OnboardingPayload>(`/devices/${deviceId}/onboarding`);
    useFilterStore.getState().setOnboardingDefaults({
      mood_ids: [],
      age_band_ids: [onboarding.age_band_id],
      life_stage_ids: [onboarding.life_stage_id],
      interest_ids: onboarding.interest_ids,
      music_genre_ids: onboarding.music_genre_ids,
      aesthetic_ids: onboarding.aesthetic_ids,
    });
  } catch (err) {
    console.warn("[orbit] onboarding defaults fetch failed", err);
  }
}

export async function ensureDeviceRegistration() {
  let installationId = await SecureStore.getItemAsync(INSTALLATION_KEY);
  if (!installationId) {
    installationId = uuidv4();
    await SecureStore.setItemAsync(INSTALLATION_KEY, installationId);
  }

  let deviceId = await SecureStore.getItemAsync(DEVICE_ID_KEY);

  const payload = {
    installation_id: installationId,
    platform: "ios",
    app_version: "0.1.0",
  };

  const device = await apiRequest<{ id: string; onboarding_completed: boolean }>("/devices", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  if (!deviceId) {
    deviceId = device.id;
    await SecureStore.setItemAsync(DEVICE_ID_KEY, deviceId);
  }

  const onboardFlag = await SecureStore.getItemAsync(ONBOARDING_KEY);
  const onboarded = onboardFlag === "1" || device.onboarding_completed;
  if (onboarded && onboardFlag !== "1") {
    await SecureStore.setItemAsync(ONBOARDING_KEY, "1");
  }

  const set = useAppStore.getState();
  set.setDeviceId(deviceId);
  set.setOnboarded(onboarded);

  // Intentionally do NOT pre-fill the filter store from onboarding. Filters
  // are inert by default and only apply once the user explicitly edits them
  // in the FilterModal and taps Apply. We do, however, cache the onboarding
  // selections so "Clear all" inside the modal can restore them.
  if (onboarded) {
    await loadOnboardingDefaults(deviceId);
  }
}

export async function markOnboardingDone(snapshot?: {
  age_band_id: number;
  life_stage_id: number;
  interest_ids: number[];
  music_genre_ids: number[];
  aesthetic_ids: number[];
}) {
  await SecureStore.setItemAsync(ONBOARDING_KEY, "1");
  useAppStore.getState().setOnboarded(true);
  if (snapshot) {
    // Cache the just-completed onboarding as the modal's "Clear all" target,
    // without touching the active (empty) filters.
    useFilterStore.getState().setOnboardingDefaults({
      mood_ids: [],
      age_band_ids: [snapshot.age_band_id],
      life_stage_ids: [snapshot.life_stage_id],
      interest_ids: snapshot.interest_ids,
      music_genre_ids: snapshot.music_genre_ids,
      aesthetic_ids: snapshot.aesthetic_ids,
    });
  }
}

export async function resetDevice() {
  const { deviceId, setDeviceId, setOnboarded, setTrackingState, setSelectedMood, setBootState } =
    useAppStore.getState();

  if (deviceId) {
    try {
      await apiRequest(`/devices/${deviceId}`, { method: "DELETE" });
    } catch (err) {
      console.warn("[orbit] reset: backend delete failed", err);
    }
  }

  await SecureStore.deleteItemAsync(INSTALLATION_KEY);
  await SecureStore.deleteItemAsync(DEVICE_ID_KEY);
  await SecureStore.deleteItemAsync(ONBOARDING_KEY);

  useFilterStore.getState().reset();
  useFilterStore.getState().setOnboardingDefaults(null);
  setSelectedMood(null);
  setTrackingState(false, null);
  setOnboarded(false);
  setDeviceId(null);
  setBootState("loading");

  await ensureDeviceRegistration();
  setBootState("ready");
}
