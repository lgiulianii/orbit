import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { OrbitMark } from "@/components/OrbitMark";
import { PhoneShell } from "@/components/PhoneShell";
import { patchState } from "@/lib/orbit-store";

export const Route = createFileRoute("/onboarding")({
  head: () => ({
    meta: [
      { title: "Set your vibe — Orbit" },
      { name: "description", content: "Build an anonymous, on-device vibe profile. No account, no name." },
    ],
  }),
  component: Onboarding,
});

const AGE = ["18–22", "23–27", "28–34", "35–44", "45+"];
const STAGE = ["student", "young pro", "settled", "visiting"];
const MUSIC = ["techno", "house", "indie", "hip-hop", "pop", "jazz", "rock", "latin", "ambient"];
const VIBE = ["chilled", "arty", "hippie", "classy", "sporty", "underground", "queer-friendly"];

function Onboarding() {
  const navigate = useNavigate();
  const [age, setAge] = useState("");
  const [stage, setStage] = useState("");
  const [music, setMusic] = useState<string[]>([]);
  const [vibe, setVibe] = useState<string[]>([]);

  function toggle(list: string[], v: string, max: number, set: (l: string[]) => void) {
    if (list.includes(v)) set(list.filter((x) => x !== v));
    else if (list.length < max) set([...list, v]);
  }

  const ready = age && stage && music.length > 0 && vibe.length > 0;

  function submit() {
    if (!ready) return;
    patchState({ profile: { age, stage, music, vibe } });
    navigate({ to: "/gate" });
  }

  function skip() {
    patchState({ profile: { age: "skip", stage: "skip", music: [], vibe: [] } });
    navigate({ to: "/gate" });
  }

  return (
    <PhoneShell>
      <div className="flex min-h-screen flex-col">
        <div className="flex-1 overflow-y-auto px-5 pt-10 pb-6">
          <OrbitMark size={20} />
          <h1 className="mt-4 text-[26px] font-extrabold tracking-tight leading-tight" style={{ color: "#182045" }}>
            Set your vibe
          </h1>
          <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "#8B7E6B" }}>
            No account. No name. This stays on your device.
          </p>

          <Section title="Age band" hint="pick one">
            <Chips>
              {AGE.map((o) => (
                <Chip key={o} active={age === o} onClick={() => setAge(o)}>{o}</Chip>
              ))}
            </Chips>
          </Section>

          <Section title="Life stage" hint="pick one">
            <Chips>
              {STAGE.map((o) => (
                <Chip key={o} active={stage === o} onClick={() => setStage(o)}>{o}</Chip>
              ))}
            </Chips>
          </Section>

          <Section title="Music" hint={`${music.length}/3`}>
            <Chips>
              {MUSIC.map((o) => (
                <Chip key={o} active={music.includes(o)} onClick={() => toggle(music, o, 3, setMusic)}>
                  {o}
                </Chip>
              ))}
            </Chips>
          </Section>

          <Section title="Vibe" hint={`${vibe.length}/2`}>
            <Chips>
              {VIBE.map((o) => (
                <Chip key={o} active={vibe.includes(o)} onClick={() => toggle(vibe, o, 2, setVibe)}>
                  {o}
                </Chip>
              ))}
            </Chips>
          </Section>
        </div>

        <div className="border-t bg-white px-5 py-3 pb-8" style={{ borderColor: "#D4C8B8" }}>
          <button
            onClick={submit}
            disabled={!ready}
            className="w-full rounded-2xl py-3.5 text-[15px] font-bold text-white transition active:scale-[0.98] disabled:opacity-40"
            style={{ background: "#182045" }}
          >
            Continue
          </button>
          <button onClick={skip} className="mx-auto mt-2 block text-[12.5px] font-semibold" style={{ color: "#8B7E6B" }}>
            skip for now
          </button>
        </div>
      </div>
    </PhoneShell>
  );
}

function Section({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-[0.08em]" style={{ color: "#182045" }}>{title}</span>
        <span className="text-[10.5px]" style={{ color: "#8B7E6B" }}>{hint}</span>
      </div>
      {children}
    </div>
  );
}

function Chips({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

export function Chip({
  children, active, onClick, accent = "navy",
}: {
  children: React.ReactNode;
  active?: boolean;
  onClick?: () => void;
  accent?: "navy" | "teal" | "coral" | "blue";
}) {
  const colors: Record<string, string> = {
    navy: "#182045",
    teal: "#3D7590",
    coral: "#FDC43E",
    blue: "#3D7590",
  };
  const bg = active ? colors[accent] : "#fff";
  const fg = active ? "#fff" : "#182045";
  const border = active ? colors[accent] : "#D4C8B8";
  return (
    <button
      onClick={onClick}
      className="rounded-full border px-3.5 py-2 text-[13px] font-medium transition"
      style={{ background: bg, color: fg, borderColor: border, borderWidth: 1.5 }}
    >
      {children}
    </button>
  );
}

export function LockLine() {
  return (
    <div className="flex items-center justify-center gap-1.5 text-[10.5px]" style={{ color: "#8B7E6B" }}>
      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
        <rect x="5" y="11" width="14" height="9" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
      100% anonymous · stored on your device
    </div>
  );
}
