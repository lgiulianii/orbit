import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, View } from "react-native";

import { apiRequest } from "../api/client";
import { Chip } from "../components/Chip";
import { markOnboardingDone } from "../hooks/useBootstrap";
import { useFilters } from "../hooks/useFilters";
import { useAppStore } from "../store/appStore";

export function OnboardingScreen() {
  const [ageBandId, setAgeBandId] = useState<number | null>(null);
  const [lifeStageId, setLifeStageId] = useState<number | null>(null);
  const [interestIds, setInterestIds] = useState<number[]>([]);
  const [musicIds, setMusicIds] = useState<number[]>([]);
  const [aestheticIds, setAestheticIds] = useState<number[]>([]);
  const { deviceId } = useAppStore();
  const { data: filters, loading, error } = useFilters();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color="#182045" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, backgroundColor: "#FFFFFF", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <Text style={{ color: "#182045", fontWeight: "700", marginBottom: 8 }}>Couldn't load options</Text>
        <Text style={{ color: "#8B7E6B", textAlign: "center" }}>{error.message}</Text>
      </View>
    );
  }

  const canSubmit = !!ageBandId && !!lifeStageId && interestIds.length > 0;

  const toggle = (values: number[], value: number, set: (v: number[]) => void, max?: number) => {
    if (values.includes(value)) {
      set(values.filter((x) => x !== value));
      return;
    }
    if (max && values.length >= max) return;
    set([...values, value]);
  };

  const submit = async () => {
    if (!deviceId || !canSubmit || !ageBandId || !lifeStageId) return;

    await apiRequest(`/devices/${deviceId}/onboarding`, {
      method: "PUT",
      body: JSON.stringify({
        age_band_id: ageBandId,
        life_stage_id: lifeStageId,
        interest_ids: interestIds,
        music_genre_ids: musicIds,
        aesthetic_ids: aestheticIds,
      }),
    });
    await markOnboardingDone({
      age_band_id: ageBandId,
      life_stage_id: lifeStageId,
      interest_ids: interestIds,
      music_genre_ids: musicIds,
      aesthetic_ids: aestheticIds,
    });
    Alert.alert("Saved", "Onboarding complete");
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: "#FFFFFF" }} contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
      <Text style={{ fontSize: 30, fontWeight: "800", color: "#182045", marginBottom: 8 }}>Set your vibe</Text>
      <Text style={{ color: "#8B7E6B", marginBottom: 16 }}>No account. Device-only profile.</Text>

      <Text style={{ fontWeight: "700", marginBottom: 8, color: "#182045" }}>Age band</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {filters.age_bands.map((a) => (
          <Chip key={a.id} label={a.label} active={ageBandId === a.id} onPress={() => setAgeBandId(a.id)} />
        ))}
      </View>

      <Text style={{ fontWeight: "700", marginBottom: 8, color: "#182045" }}>Life stage</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {filters.life_stages.map((s) => (
          <Chip key={s.id} label={s.label} active={lifeStageId === s.id} onPress={() => setLifeStageId(s.id)} />
        ))}
      </View>

      <Text style={{ fontWeight: "700", marginBottom: 8, color: "#182045" }}>Interests (max 2)</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {filters.interests.map((i) => (
          <Chip
            key={i.id}
            label={i.label}
            active={interestIds.includes(i.id)}
            onPress={() => toggle(interestIds, i.id, setInterestIds, 2)}
          />
        ))}
      </View>

      <Text style={{ fontWeight: "700", marginBottom: 8, color: "#182045" }}>Music (multi-select)</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 18 }}>
        {filters.music_genres.map((m) => (
          <Chip key={m.id} label={m.label} active={musicIds.includes(m.id)} onPress={() => toggle(musicIds, m.id, setMusicIds)} />
        ))}
      </View>

      <Text style={{ fontWeight: "700", marginBottom: 8, color: "#182045" }}>Aesthetic (multi-select)</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 24 }}>
        {filters.aesthetics.map((a) => (
          <Chip
            key={a.id}
            label={a.label}
            active={aestheticIds.includes(a.id)}
            onPress={() => toggle(aestheticIds, a.id, setAestheticIds)}
          />
        ))}
      </View>

      <Pressable
        onPress={submit}
        disabled={!canSubmit}
        style={{
          backgroundColor: "#182045",
          opacity: canSubmit ? 1 : 0.4,
          paddingVertical: 14,
          borderRadius: 12,
          alignItems: "center",
        }}
      >
        <Text style={{ color: "#FFFFFF", fontWeight: "700", fontSize: 16 }}>Continue</Text>
      </Pressable>
    </ScrollView>
  );
}
