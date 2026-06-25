import * as Location from "expo-location";
import { AppState } from "react-native";

import { apiRequest } from "../api/client";
import { useAppStore } from "../store/appStore";

let subscription: Location.LocationSubscription | null = null;
let appStateSubscription: { remove: () => void } | null = null;
let pendingPoints: any[] = [];

async function flushPoints(sessionId: string, deviceId: string) {
  if (pendingPoints.length === 0) return;
  const points = pendingPoints;
  pendingPoints = [];
  await apiRequest(`/tracking/sessions/${sessionId}/points:batch`, {
    method: "POST",
    body: JSON.stringify({ device_id: deviceId, points }),
  });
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
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 15000,
      distanceInterval: 15,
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

      if (pendingPoints.length >= 20) {
        await flushPoints(started.session_id, deviceId);
      }
    },
  );

  appStateSubscription = AppState.addEventListener("change", async (nextState) => {
    if (nextState !== "active") {
      await stopTracking("app_background");
    }
  });

  setInterval(async () => {
    const { activeSessionId, isTrackingActive } = useAppStore.getState();
    if (!isTrackingActive || !activeSessionId || !deviceId) return;
    await flushPoints(activeSessionId, deviceId);
  }, 30000);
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
  pendingPoints = [];

  setTrackingState(false, null);
}
