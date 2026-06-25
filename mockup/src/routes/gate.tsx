import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { OrbitMark } from "@/components/OrbitMark";
import { LockLine } from "./onboarding";
import { loadState, patchState } from "@/lib/orbit-store";
import { MOODS, type Mood } from "@/lib/orbit-mock";
import athensMap from "@/assets/athens-map.jpg.asset.json";

export const Route = createFileRoute("/gate")({
  head: () => ({
    meta: [
      { title: "Emit your signal — Orbit" },
      { name: "description", content: "Reciprocity gate: emit an anonymous signal to see the live vibe map." },
    ],
  }),
  component: Gate,
});

function Gate() {
  const navigate = useNavigate();
  const [mood, setMood] = useState<Mood | null>(() => loadState().todayMood);

  function release() {
    patchState({ releasing: true, releasedAt: Date.now(), todayMood: mood });
    navigate({ to: "/map" });
  }

  function preview() {
    patchState({ releasing: false, todayMood: mood });
    navigate({ to: "/map", search: { preview: 1 } });
  }

  return (
    <div className="relative grid min-h-screen w-full place-items-center overflow-hidden" style={{ background: "#182045" }}>
      {/* blurred Athens map background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `url(${athensMap.url})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 30% 30%, rgba(61,117,144,0.18), transparent 55%)," +
            "radial-gradient(circle at 70% 75%, rgba(253,196,62,0.18), transparent 55%)," +
            "linear-gradient(180deg, rgba(24,32,69,0.55), rgba(24,32,69,0.78))",
        }}
      />

      <div className="absolute top-8 left-1/2 -translate-x-1/2">
        <OrbitMark size={20} light />
      </div>

      <div className="relative grid w-full max-w-[440px] place-items-center px-6 pt-20 pb-24">
        {/* Mood of the day */}
        <div className="w-full">
          <div className="mb-3 text-center text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
            mood of the day
          </div>
          <div className="grid grid-cols-3 gap-2">
            {MOODS.map((m) => {
              const active = mood === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setMood(active ? null : m.id)}
                  className="flex flex-col items-center justify-center gap-1 rounded-2xl border py-3 text-[12px] font-semibold transition"
                  style={{
                    background: active ? "#fff" : "rgba(255,255,255,0.08)",
                    color: active ? "#182045" : "#fff",
                    borderColor: active ? "#fff" : "rgba(255,255,255,0.25)",
                    borderWidth: 1.5,
                  }}
                >
                  <span className="text-[20px] leading-none">{m.emoji}</span>
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <h1 className="mt-10 text-center text-[24px] font-extrabold leading-tight tracking-tight text-white">
          Emit your signal<br />to see who's around.
        </h1>

        <button
          onClick={release}
          className="mt-6 w-full max-w-[320px] rounded-2xl py-4 text-[15px] font-bold uppercase tracking-wider text-white shadow-lg active:scale-[0.98]"
          style={{ background: "#FDC43E", boxShadow: "0 10px 30px rgba(253,196,62,0.4)" }}
        >
          Emit Signal
        </button>
        <button onClick={preview} className="mt-3 text-[13px] font-semibold text-white/65 underline-offset-4 hover:text-white hover:underline">
          Just browse a preview
        </button>
      </div>

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-white/60">
        <LockLine />
      </div>
    </div>
  );
}
