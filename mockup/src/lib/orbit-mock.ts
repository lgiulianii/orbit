export type Mood = "socialise" | "chill" | "dance" | "eat" | "culture" | "outdoors";

export type Cluster = {
  id: string;
  name: string;
  x: number; // percent 0-100
  y: number; // percent 0-100
  size: number; // people count
  vibeColor: string; // hex
  mood: Mood;
  tags: string[];
  freshnessMin: number; // minutes since last signal
  distanceMin: number; // walking minutes
  energy: number; // 0-100
  blurb: string;
};

export const MOODS: { id: Mood; label: string; emoji: string }[] = [
  { id: "socialise", label: "social", emoji: "💬" },
  { id: "chill", label: "chill", emoji: "🌙" },
  { id: "dance", label: "dance", emoji: "🪩" },
  { id: "eat", label: "eat", emoji: "🍜" },
  { id: "culture", label: "culture", emoji: "🎨" },
  { id: "outdoors", label: "outdoors", emoji: "🌿" },
];

export const CLUSTERS: Cluster[] = [
  {
    id: "c1",
    name: "Kallidromiou rooftops",
    x: 32, y: 28, size: 48, vibeColor: "#E4B486", mood: "socialise",
    tags: ["after-work", "wine", "queer-friendly"],
    freshnessMin: 3, distanceMin: 7, energy: 72,
    blurb: "Slow-build social crowd, mostly 25–32, lots of arrivals in the last 20 min.",
  },
  {
    id: "c2",
    name: "Gazi warehouse",
    x: 64, y: 42, size: 187, vibeColor: "#3D7590", mood: "dance",
    tags: ["techno", "late", "underground"],
    freshnessMin: 1, distanceMin: 14, energy: 94,
    blurb: "Big dance pulse, very high energy, mostly 23–30. Rising fast.",
  },
  {
    id: "c3",
    name: "Exarcheia bookshop",
    x: 22, y: 58, size: 19, vibeColor: "#FDC43E", mood: "culture",
    tags: ["arty", "talks", "indie"],
    freshnessMin: 8, distanceMin: 6, energy: 41,
    blurb: "Small literary cluster, conversation-heavy. Steady all evening.",
  },
  {
    id: "c4",
    name: "Petralona table",
    x: 50, y: 22, size: 34, vibeColor: "#E4B486", mood: "eat",
    tags: ["neighborhood", "wine", "long-table"],
    freshnessMin: 5, distanceMin: 11, energy: 64,
    blurb: "Dinner crowd, warm vibe, lingering. 28–38 mostly.",
  },
  {
    id: "c5",
    name: "Lycabettus path",
    x: 78, y: 64, size: 12, vibeColor: "#FDC43E", mood: "outdoors",
    tags: ["walk", "sunset", "quiet"],
    freshnessMin: 14, distanceMin: 18, energy: 28,
    blurb: "Sparse, peaceful — walkers and a small picnic up top.",
  },
  {
    id: "c6",
    name: "Koukaki backyard",
    x: 42, y: 74, size: 27, vibeColor: "#E4B486", mood: "chill",
    tags: ["indie", "low-key", "students"],
    freshnessMin: 4, distanceMin: 9, energy: 48,
    blurb: "Mellow backyard bar, indie playlist, small crew of students.",
  },
  {
    id: "c7",
    name: "Plaka gallery night",
    x: 70, y: 22, size: 41, vibeColor: "#FDC43E", mood: "culture",
    tags: ["openings", "art", "wine"],
    freshnessMin: 2, distanceMin: 12, energy: 58,
    blurb: "Gallery hop, crowd flowing between three openings.",
  },
];

export function clusterById(id: string) {
  return CLUSTERS.find((c) => c.id === id);
}
