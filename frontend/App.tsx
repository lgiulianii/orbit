import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";
import { SafeAreaView, View } from "react-native";

import { SplashScreen } from "./src/screens/SplashScreen";
import { OnboardingScreen } from "./src/screens/OnboardingScreen";
import { MoodGateScreen } from "./src/screens/MoodGateScreen";
import { MainMapScreen } from "./src/screens/MainMapScreen";
import { useAppStore } from "./src/store/appStore";
import { ensureDeviceRegistration } from "./src/hooks/useBootstrap";

const queryClient = new QueryClient();

function AppShell() {
  const { bootState, isOnboarded, isTrackingActive, setBootState } = useAppStore();

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      try {
        await ensureDeviceRegistration();
      } catch (err) {
        console.error("[orbit] bootstrap failed", err);
      }
      if (!cancelled) setBootState("ready");
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [setBootState]);

  if (bootState !== "ready") {
    return <SplashScreen />;
  }

  if (!isOnboarded) {
    return <OnboardingScreen />;
  }

  return (
    <View style={{ flex: 1 }}>
      <MainMapScreen />
      {!isTrackingActive ? <MoodGateScreen /> : null}
    </View>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#182045" }}>
        <View style={{ flex: 1 }}>
          <AppShell />
        </View>
      </SafeAreaView>
    </QueryClientProvider>
  );
}
