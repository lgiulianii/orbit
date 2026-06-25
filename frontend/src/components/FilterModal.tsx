import { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Chip } from "./Chip";
import { useFilters, type FilterValue } from "../hooks/useFilters";
import { useFilterStore, type ClusterFilters } from "../store/filterStore";

type Props = {
  visible: boolean;
  onClose: () => void;
};

function Section({
  title,
  values,
  selected,
  onToggle,
}: {
  title: string;
  values: FilterValue[];
  selected: number[];
  onToggle: (id: number) => void;
}) {
  if (!values.length) return null;
  return (
    <View style={{ marginBottom: 18 }}>
      <Text style={{ fontWeight: "700", marginBottom: 8, color: "#182045" }}>{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {values.map((v) => (
          <Chip key={v.id} label={v.label} active={selected.includes(v.id)} onPress={() => onToggle(v.id)} />
        ))}
      </View>
    </View>
  );
}

export function FilterModal({ visible, onClose }: Props) {
  const { data: filters, loading, error } = useFilters();
  const setFilters = useFilterStore((s) => s.setFilters);
  const resetFilters = useFilterStore((s) => s.reset);
  const onboardingDefaults = useFilterStore((s) => s.onboardingDefaults);

  const mood_ids = useFilterStore((s) => s.mood_ids);
  const age_band_ids = useFilterStore((s) => s.age_band_ids);
  const life_stage_ids = useFilterStore((s) => s.life_stage_ids);
  const interest_ids = useFilterStore((s) => s.interest_ids);
  const music_genre_ids = useFilterStore((s) => s.music_genre_ids);
  const aesthetic_ids = useFilterStore((s) => s.aesthetic_ids);

  const [draft, setDraft] = useState<ClusterFilters>({
    mood_ids,
    age_band_ids,
    life_stage_ids,
    interest_ids,
    music_genre_ids,
    aesthetic_ids,
  });

  useEffect(() => {
    if (!visible) return;
    // Active filters are inert by default. When the user opens the modal and
    // hasn't applied anything yet, seed the draft from their onboarding
    // selections so they can edit / unselect rather than start from scratch.
    // If active filters ARE set, mirror those so the modal reflects the
    // currently-applied state.
    const activeEmpty =
      mood_ids.length === 0 &&
      age_band_ids.length === 0 &&
      life_stage_ids.length === 0 &&
      interest_ids.length === 0 &&
      music_genre_ids.length === 0 &&
      aesthetic_ids.length === 0;

    if (activeEmpty && onboardingDefaults) {
      setDraft({
        mood_ids: [...onboardingDefaults.mood_ids],
        age_band_ids: [...onboardingDefaults.age_band_ids],
        life_stage_ids: [...onboardingDefaults.life_stage_ids],
        interest_ids: [...onboardingDefaults.interest_ids],
        music_genre_ids: [...onboardingDefaults.music_genre_ids],
        aesthetic_ids: [...onboardingDefaults.aesthetic_ids],
      });
    } else {
      setDraft({
        mood_ids,
        age_band_ids,
        life_stage_ids,
        interest_ids,
        music_genre_ids,
        aesthetic_ids,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const toggle = (key: keyof ClusterFilters, id: number) => {
    setDraft((prev) => {
      const arr = prev[key];
      return {
        ...prev,
        [key]: arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id],
      };
    });
  };

  const apply = () => {
    setFilters(draft);
    onClose();
  };

  // "Clear all" reverts the draft to the user's original onboarding selection.
  // Falls back to empty if onboarding wasn't loaded yet.
  const restoreOnboarding = () => {
    const next: ClusterFilters = onboardingDefaults
      ? {
          mood_ids: [...onboardingDefaults.mood_ids],
          age_band_ids: [...onboardingDefaults.age_band_ids],
          life_stage_ids: [...onboardingDefaults.life_stage_ids],
          interest_ids: [...onboardingDefaults.interest_ids],
          music_genre_ids: [...onboardingDefaults.music_genre_ids],
          aesthetic_ids: [...onboardingDefaults.aesthetic_ids],
        }
      : {
          mood_ids: [],
          age_band_ids: [],
          life_stage_ids: [],
          interest_ids: [],
          music_genre_ids: [],
          aesthetic_ids: [],
        };
    setDraft(next);
  };

  // "Show all" clears every filter and immediately applies, so the map shows
  // unfiltered data without requiring a second tap.
  const showAll = () => {
    const empty: ClusterFilters = {
      mood_ids: [],
      age_band_ids: [],
      life_stage_ids: [],
      interest_ids: [],
      music_genre_ids: [],
      aesthetic_ids: [],
    };
    setDraft(empty);
    resetFilters();
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{ backgroundColor: "#FFFFFF", padding: 20, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: "85%" }}
        >
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
            <Text style={{ fontSize: 20, fontWeight: "700", color: "#182045" }}>Filters</Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
              <Pressable onPress={restoreOnboarding}>
                <Text style={{ color: "#8B7E6B", fontWeight: "600" }}>Clear all</Text>
              </Pressable>
              <Pressable
                onPress={onClose}
                hitSlop={10}
                style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "#EFE8D8", alignItems: "center", justifyContent: "center" }}
              >
                <Text style={{ color: "#182045", fontWeight: "800" }}>✕</Text>
              </Pressable>
            </View>
          </View>

          {loading ? (
            <View style={{ paddingVertical: 40, alignItems: "center" }}>
              <ActivityIndicator size="large" color="#182045" />
            </View>
          ) : error ? (
            <Text style={{ color: "#B23A48", marginBottom: 16 }}>Couldn't load filters: {error.message}</Text>
          ) : (
            <ScrollView style={{ marginBottom: 12 }}>
              <Section title="Mood" values={filters.moods} selected={draft.mood_ids} onToggle={(id) => toggle("mood_ids", id)} />
              <Section title="Age band" values={filters.age_bands} selected={draft.age_band_ids} onToggle={(id) => toggle("age_band_ids", id)} />
              <Section title="Life stage" values={filters.life_stages} selected={draft.life_stage_ids} onToggle={(id) => toggle("life_stage_ids", id)} />
              <Section title="Interests" values={filters.interests} selected={draft.interest_ids} onToggle={(id) => toggle("interest_ids", id)} />
              <Section title="Music" values={filters.music_genres} selected={draft.music_genre_ids} onToggle={(id) => toggle("music_genre_ids", id)} />
              <Section title="Aesthetic" values={filters.aesthetics} selected={draft.aesthetic_ids} onToggle={(id) => toggle("aesthetic_ids", id)} />
            </ScrollView>
          )}

          <View style={{ flexDirection: "row", gap: 10 }}>
            <Pressable
              onPress={showAll}
              disabled={loading}
              style={{ flex: 1, backgroundColor: "#EFE8D8", opacity: loading ? 0.4 : 1, padding: 14, borderRadius: 12 }}
            >
              <Text style={{ color: "#182045", textAlign: "center", fontWeight: "700" }}>Show all</Text>
            </Pressable>
            <Pressable
              onPress={apply}
              disabled={loading}
              style={{ flex: 2, backgroundColor: "#182045", opacity: loading ? 0.4 : 1, padding: 14, borderRadius: 12 }}
            >
              <Text style={{ color: "#FFFFFF", textAlign: "center", fontWeight: "700" }}>Apply</Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
