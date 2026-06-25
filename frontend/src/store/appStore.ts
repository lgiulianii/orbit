import { create } from "zustand";

export type BootState = "loading" | "ready";

type AppStore = {
  bootState: BootState;
  deviceId: string | null;
  isOnboarded: boolean;
  isTrackingActive: boolean;
  activeSessionId: string | null;
  selectedMoodId: number | null;
  setBootState: (bootState: BootState) => void;
  setDeviceId: (deviceId: string | null) => void;
  setOnboarded: (isOnboarded: boolean) => void;
  setTrackingState: (active: boolean, sessionId?: string | null) => void;
  setSelectedMood: (moodId: number | null) => void;
};

export const useAppStore = create<AppStore>((set) => ({
  bootState: "loading",
  deviceId: null,
  isOnboarded: false,
  isTrackingActive: false,
  activeSessionId: null,
  selectedMoodId: null,
  setBootState: (bootState) => set({ bootState }),
  setDeviceId: (deviceId) => set({ deviceId }),
  setOnboarded: (isOnboarded) => set({ isOnboarded }),
  setTrackingState: (active, sessionId = null) => set({ isTrackingActive: active, activeSessionId: sessionId }),
  setSelectedMood: (moodId) => set({ selectedMoodId: moodId }),
}));
