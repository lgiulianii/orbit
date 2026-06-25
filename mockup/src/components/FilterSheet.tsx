import { useEffect, useState } from "react";
import { MOODS, type Mood } from "@/lib/orbit-mock";
import type { VibeProfile, OrbitFilters } from "@/lib/orbit-store";

type Props = {
  open: boolean;
  onClose: () => void;
  profile: VibeProfile | null;
  value: OrbitFilters;
  onApply: (f: OrbitFilters) => void;
};

export function FilterSheet({ open, onClose, profile, value, onApply }: Props) {
  const [moods, setMoods] = useState<Mood[]>(value.moods);
  const [music, setMusic] = useState<string[]>(value.music);
  const [vibe, setVibe] = useState<string[]>(value.vibe);

  useEffect(() => {
    if (open) {
      setMoods(value.moods);
      setMusic(value.music);
      setVibe(value.vibe);
    }
  }, [open, value]);

  if (!open) return null;

  const userMusic = profile?.music ?? [];
  const userVibe = profile?.vibe ?? [];

  function toggle<T>(list: T[], v: T, set: (l: T[]) => void) {
    set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  }

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[440px] rounded-t-3xl bg-white p-5 pb-8 shadow-2xl">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full" style={{ background: "#D4C8B8" }} />
        <div className="flex items-center justify-between">
          <h2 className="text-[18px] font-extrabold" style={{ color: "#182045" }}>Filters</h2>
          <button onClick={onClose} className="text-[12px] font-semibold" style={{ color: "#8B7E6B" }}>close</button>
        </div>
        <p className="mt-1 text-[12px]" style={{ color: "#8B7E6B" }}>
          Preselected from your vibe profile. Tap to narrow the map.
        </p>

        <FSection title="Mood of the day">
          {MOODS.map((m) => (
            <FChip key={m.id} active={moods.includes(m.id)} onClick={() => toggle(moods, m.id, setMoods)}>
              <span className="mr-1">{m.emoji}</span>{m.label}
            </FChip>
          ))}
        </FSection>

        {userMusic.length > 0 && (
          <FSection title="Music">
            {userMusic.map((m) => (
              <FChip key={m} active={music.includes(m)} onClick={() => toggle(music, m, setMusic)}>{m}</FChip>
            ))}
          </FSection>
        )}

        {userVibe.length > 0 && (
          <FSection title="Vibe">
            {userVibe.map((v) => (
              <FChip key={v} active={vibe.includes(v)} onClick={() => toggle(vibe, v, setVibe)}>{v}</FChip>
            ))}
          </FSection>
        )}

        <button
          onClick={() => { onApply({ moods, music, vibe }); onClose(); }}
          className="mt-5 w-full rounded-2xl py-3.5 text-[15px] font-bold text-white active:scale-[0.98]"
          style={{ background: "#182045" }}
        >
          Apply
        </button>
      </div>
    </div>
  );
}

function FSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <div className="mb-2 text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: "#182045" }}>{title}</div>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function FChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className="rounded-full border px-3.5 py-2 text-[13px] font-medium transition"
      style={{
        background: active ? "#182045" : "#fff",
        color: active ? "#fff" : "#182045",
        borderColor: active ? "#182045" : "#D4C8B8",
        borderWidth: 1.5,
      }}
    >
      {children}
    </button>
  );
}
