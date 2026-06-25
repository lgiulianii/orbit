import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { MapCanvas } from "@/components/MapCanvas";
import { CLUSTERS } from "@/lib/orbit-mock";
import { patchState } from "@/lib/orbit-store";
import { LockLine } from "./onboarding";

export const Route = createFileRoute("/stopped")({
  head: () => ({
    meta: [
      { title: "Stopped — Orbit" },
      { name: "description", content: "You stopped releasing. The map is locked until you release again." },
    ],
  }),
  component: Stopped,
});

function Stopped() {
  const navigate = useNavigate();

  function releaseAgain() {
    patchState({ releasing: true, releasedAt: Date.now() });
    navigate({ to: "/map" });
  }

  return (
    <div className="relative min-h-screen w-full overflow-hidden" style={{ background: "#182045" }}>
      {/* locked map */}
      <div className="absolute inset-0" style={{ filter: "blur(8px) saturate(0.6)" }}>
        <MapCanvas clusters={CLUSTERS} dim />
      </div>
      <div className="absolute inset-0" style={{ background: "rgba(24,32,69,0.55)" }} />

      {/* lock icon */}
      <div className="absolute left-1/2 top-[28%] -translate-x-1/2">
        <div className="grid h-16 w-16 place-items-center rounded-2xl bg-white/10 backdrop-blur">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2">
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        </div>
      </div>

      {/* bottom sheet */}
      <div className="absolute inset-x-0 bottom-0 rounded-t-[28px] bg-white px-5 pt-5 pb-10 shadow-2xl">
        <div className="mx-auto mb-4 h-1 w-12 rounded-full" style={{ background: "#D4C8B8" }} />
        <h2 className="text-[22px] font-extrabold tracking-tight" style={{ color: "#182045" }}>
          You stopped releasing
        </h2>
        <p className="mt-2 text-[13.5px] leading-relaxed" style={{ color: "#8B7E6B" }}>
          The live map is locked. Your signal is no longer broadcasting — and you can't see the live crowds either.
          That's the deal: Orbit is reciprocal.
        </p>

        <button
          onClick={releaseAgain}
          className="mt-5 w-full rounded-2xl py-3.5 text-[15px] font-bold text-white active:scale-[0.98]"
          style={{ background: "#FDC43E", boxShadow: "0 10px 30px rgba(253,196,62,0.35)" }}
        >
          Release again
        </button>
        <button
          onClick={() => navigate({ to: "/map", search: { preview: 1 } })}
          className="mt-2 w-full rounded-2xl border bg-white py-3.5 text-[14px] font-bold"
          style={{ borderColor: "#D4C8B8", color: "#182045", borderWidth: 1.5 }}
        >
          Browse a preview instead
        </button>

        <div className="mt-4">
          <LockLine />
        </div>
      </div>
    </div>
  );
}
