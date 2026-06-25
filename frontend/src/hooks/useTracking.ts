import * as Location from "expo-location";
import { AppState } from "react-native";

import { apiRequest } from "../api/client";
import { useAppStore } from "../store/appStore";

const TRACK_SAMPLE_INTERVAL_MS = 10000;
const FLUSH_INTERVAL_MS = 10000;
const BATCH_FLUSH_THRESHOLD = 10;

let subscription: Location.LocationSubscription | null = null;
let appStateSubscription: { remove: () => void } | null = null;
let flushInterval: ReturnType<typeof setInterval> | null = null;
let isFlushing = false;
let pendingPoints: any[] = [];

async function flushPoints(sessionId: string, deviceId: string) {
  if (pendingPoints.length === 0 || isFlushing) return;

  const points = pendingPoints.splice(0, pendingPoints.length);
  isFlushing = true;
  try {
    await apiRequest(`/tracking/sessions/${sessionId}/points:batch`, {
      method: "POST",
      body: JSON.stringify({ device_id: deviceId, points }),
    });
  } catch (err) {
    // Keep unsent points for retry on the next flush tick.
    pendingPoints = points.concat(pendingPoints);
    throw err;
  } finally {
    isFlushing = false;
  }
}

export async function startTracking(moodId: number) {
  const { deviceId, setTrackingState, setSelectedMood } = useAppStore.getState();
  if (!deviceId) throw new Error("Device not ready");

  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Location permission denied");
  }

  const started = await apiRequest<{ session_id: string }>("/tracking/sessions/start", {
    method: "POST",
    body: JSON.stringify({ device_id: deviceId, mood_id: moodId }),
  });

  setTrackingState(true, started.session_id);
  setSelectedMood(moodId);

  subscription = await Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: TRACK_SAMPLE_INTERVAL_MS,
      distanceInterval: 0,
    },
    async (position) => {
      pendingPoints.push({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        timestamp: new Date(position.timestamp).toISOString(),
        accuracy_m: position.coords.accuracy,
        speed_m_s: position.coords.speed,
        heading_deg: position.coords.heading,
        altitude_m: position.coords.altitude,
        source: "gps",
      });

      if (pendingPoints.length >= BATCH_FLUSH_THRESHOLD) {
        try {
          await flushPoints(started.session_id, deviceId);
        } catch (err) {
          console.warn("[orbit] points flush failed", err);
        }
      }
    },
  );

  appStateSubscription = AppState.addEventListener("change", async (nextState) => {
    if (nextState !== "active") {
      await stopTracking("app_background");
    }
  });

  if (flushInterval) {
    clearInterval(flushInterval);
  }

  flushInterval = setInterval(async () => {
    const { activeSessionId, isTrackingActive, deviceId: liveDeviceId } = useAppStore.getState();
    if (!isTrackingActive || !activeSessionId || !liveDeviceId) return;
    try {
      await flushPoints(activeSessionId, liveDeviceId);
    } catch (err) {
      console.warn("[orbit] points periodic flush failed", err);
    }
  }, FLUSH_INTERVAL_MS);
}

export async function stopTracking(reason: "explicit_stop" | "app_closed" | "app_terminated" | "app_background") {
  const { activeSessionId, deviceId, setTrackingState } = useAppStore.getState();
  if (!activeSessionId || !deviceId) return;

  await flushPoints(activeSessionId, deviceId);
  await apiRequest(`/tracking/sessions/${activeSessionId}/stop`, {
    method: "POST",
    body: JSON.stringify({ stop_reason: reason }),
  });

  subscription?.remove();
  subscription = null;
  appStateSubscription?.remove();
  appStateSubscription = null;
  if (flushInterval) {
    clearInterval(flushInterval);
    flushInterval = null;
  }
  pendingPoints = [];

  setTrackingState(false, null);
}
