import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import { BlurView } from "expo-blur";

import { useFilters } from "../hooks/useFilters";
import { startTracking } from "../hooks/useTracking";

export function MoodGateScreen() {
  const [moodId, setMoodId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const { data: filters, loading: filtersLoading, error } = useFilters();

  const begin = async () => {
    if (!moodId) return;
    setLoading(true);
    try {
      await startTracking(moodId);
    } catch (error) {
      Alert.alert("Unable to start", (error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ ...StyleSheetAbsoluteFill, justifyContent: "center" }}>
      <BlurView intensity={70} tint="dark" style={StyleSheetAbsoluteFill} />
      <View
        style={{
          marginHorizontal: 20,
          padding: 22,
          borderRadius: 22,
          backgroundColor: "rgba(24,32,69,0.85)",
        }}
      >
        <Text style={{ color: "#FFFFFF", fontSize: 26, fontWeight: "800", marginBottom: 10 }}>Emit your signal</Text>
        <Text style={{ color: "#D4C8B8", marginBottom: 18 }}>
          Mood selection is required. The map stays locked until tracking starts.
        </Text>

        {filtersLoading ? (
          <ActivityIndicator size="large" color="#FDC43E" style={{ marginBottom: 20 }} />
        ) : error ? (
          <Text style={{ color: "#FDC43E", marginBottom: 20 }}>Couldn't load moods: {error.message}</Text>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 20 }}>
            {filters.moods.map((m) => (
              <Pressable
                key={m.id}
                onPress={() => setMoodId(m.id)}
                style={{
                  borderWidth: 1,
                  borderColor: moodId === m.id ? "#FDC43E" : "#D4C8B8",
                  backgroundColor: moodId === m.id ? "#FDC43E" : "transparent",
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderRadius: 999,
                }}
              >
                <Text style={{ color: moodId === m.id ? "#182045" : "#FFFFFF", fontWeight: "700" }}>{m.label}</Text>
              </Pressable>
            ))}
          </View>
        )}

        <Text style={{ color: "#D4C8B8", marginBottom: 14, fontSize: 12 }}>
          Consent placeholder: by continuing, you agree to anonymous location tracking during active sessions only.
        </Text>

        <Pressable
          onPress={begin}
          disabled={!moodId || loading}
          style={{
            opacity: !moodId || loading ? 0.5 : 1,
            backgroundColor: "#FDC43E",
            paddingVertical: 14,
            borderRadius: 12,
            alignItems: "center",
          }}
        >
          <Text style={{ color: "#182045", fontWeight: "800" }}>{loading ? "Starting..." : "Start Tracking"}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const StyleSheetAbsoluteFill = {
  position: "absolute" as const,
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
};
