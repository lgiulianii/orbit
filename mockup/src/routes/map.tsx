import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { OrbitMark } from "@/components/OrbitMark";
import { MapCanvas } from "@/components/MapCanvas";
import { FilterSheet } from "@/components/FilterSheet";
import { SlideToStop } from "@/components/SlideToStop";
import { CLUSTERS, MOODS } from "@/lib/orbit-mock";
import { loadState, patchState, type OrbitFilters, type VibeProfile } from "@/lib/orbit-store";

const searchSchema = z.object({ preview: z.coerce.number().optional() });

export const Route = createFileRoute("/map")({
  validateSearch: searchSchema,
  head: () => ({
    meta: [
      { title: "Live map — Orbit" },
      { name: "description", content: "Live anonymous vibe clusters near you." },
    ],
  }),
  component: MapScreen,
});

function MapScreen() {
  const { preview } = Route.useSearch();
  const navigate = useNavigate();
  const isPreview = preview === 1;

  const [profile, setProfile] = useState<VibeProfile | null>(null);
  const [filters, setFilters] = useState<OrbitFilters>({
    moods: MOODS.map((m) => m.id),
    music: [],
    vibe: [],
  });
  const [sheetOpen, setSheetOpen] = useState(false);

  // hydrate from localStorage (client-only)
  useEffect(() => {
    const s = loadState();
    setProfile(s.profile);
    setFilters({
      moods: s.filters?.moods ?? MOODS.map((m) => m.id),
      music: s.filters?.music ?? (s.profile?.music ?? []),
      vibe: s.filters?.vibe ?? (s.profile?.vibe ?? []),
    });
  }, []);

  const filtered = useMemo(() => {
    // NOTE: clusters carry mood only; music/vibe filters are stored but don't narrow mock data.
    if (filters.moods.length === 0) return [];
    return CLUSTERS.filter((c) => filters.moods.includes(c.mood));
  }, [filters]);

  function stop() {
    patchState({ releasing: false });
    navigate({ to: "/gate" });
  }

  const totalSelectable =
    MOODS.length + (profile?.music.length ?? 0) + (profile?.vibe.length ?? 0);
  const totalActive = filters.moods.length + filters.music.length + filters.vibe.length;
  const narrowing = totalActive < totalSelectable;

  return (
    <div className="relative min-h-screen w-full overflow-hidden" style={{ background: "#182045" }}>
      <MapCanvas
        clusters={filtered}
        preview={isPreview}
        onSelect={(id) => navigate({ to: "/cluster/$id", params: { id } })}
      />

      {/* Top header */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 pt-10">
        <div className="rounded-full bg-white/90 px-3 py-1.5 shadow">
          <OrbitMark size={16} />
        </div>
        <div className="flex items-center gap-2">
          {isPreview && (
            <span className="rounded-full px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-widest text-white" style={{ background: "#FDC43E" }}>
              preview
            </span>
          )}
          <button
            aria-label="filters"
            onClick={() => setSheetOpen(true)}
            className="relative grid h-9 w-9 place-items-center rounded-full bg-white text-[#182045] shadow"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6h18" /><path d="M6 12h12" /><path d="M10 18h4" />
            </svg>
            {narrowing && (
              <span className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[9px] font-bold text-white" style={{ background: "#FDC43E" }}>
                {totalActive}
              </span>
            )}
          </button>
          <button
            aria-label="profile"
            onClick={() => navigate({ to: "/onboarding" })}
            className="grid h-9 w-9 place-items-center rounded-full bg-white text-[#182045] shadow"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a8 8 0 0 1 16 0v1" /></svg>
          </button>
        </div>
      </header>

      {isPreview && (
        <div className="absolute inset-x-5 top-24 z-20 rounded-2xl bg-white/95 p-3 text-center shadow-lg">
          <p className="text-[12px]" style={{ color: "#8B7E6B" }}>
            You're browsing without emitting. Crowds are blurred and counts hidden.
          </p>
          <button
            onClick={() => navigate({ to: "/gate" })}
            className="mt-2 w-full rounded-xl py-2.5 text-[13px] font-bold text-white"
            style={{ background: "#FDC43E" }}
          >
            Emit to unlock
          </button>
        </div>
      )}

      {/* Bottom dock */}
      <div className="absolute inset-x-3 bottom-5 z-20 rounded-3xl bg-white p-3 shadow-2xl" style={{ boxShadow: "0 -10px 40px rgba(24,32,69,0.35)" }}>
        {!isPreview ? (
          <>
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="flex items-center gap-2 text-[12.5px] font-semibold" style={{ color: "#182045" }}>
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full" style={{ background: "#3D7590", opacity: 0.6 }} />
                  <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: "#3D7590" }} />
                </span>
                emitting · live
              </span>
              <span className="text-[11px]" style={{ color: "#8B7E6B" }}>
                {filtered.length} clusters
              </span>
            </div>
            <SlideToStop onComplete={stop} />
          </>
        ) : (
          <p className="py-2 text-center text-[10.5px]" style={{ color: "#8B7E6B" }}>
            🔒 anonymous · stored on your device
          </p>
        )}
      </div>

      <FilterSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        profile={profile}
        value={filters}
        onApply={(f) => {
          setFilters(f);
          patchState({ filters: f });
        }}
      />
    </div>
  );
}
