import { createFileRoute, useNavigate, notFound } from "@tanstack/react-router";
import { MapCanvas } from "@/components/MapCanvas";
import { clusterById, CLUSTERS } from "@/lib/orbit-mock";
import { LockLine } from "./onboarding";

export const Route = createFileRoute("/cluster/$id")({
  head: () => ({
    meta: [{ title: "Cluster — Orbit" }],
  }),
  loader: ({ params }) => {
    const c = clusterById(params.id);
    if (!c) throw notFound();
    return { cluster: c };
  },
  component: ClusterDetail,
  notFoundComponent: () => (
    <div className="grid min-h-screen place-items-center text-white" style={{ background: "#182045" }}>
      cluster not found
    </div>
  ),
});

function ClusterDetail() {
  const { cluster: c } = Route.useLoaderData();
  const navigate = useNavigate();

  return (
    <div className="relative min-h-screen w-full overflow-hidden" style={{ background: "#182045" }}>
      {/* small map preview at top */}
      <div className="relative h-[42vh] w-full">
        <MapCanvas clusters={[c, ...CLUSTERS.filter((x) => x.id !== c.id).slice(0, 3)]} dim={false} />
        <button
          onClick={() => navigate({ to: "/map" })}
          aria-label="back"
          className="absolute left-4 top-10 grid h-10 w-10 place-items-center rounded-full bg-white/15 text-white backdrop-blur"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
      </div>

      {/* sheet */}
      <div className="relative -mt-6 rounded-t-[28px] bg-white">
        {/* color hero band */}
        <div
          className="rounded-t-[28px] px-5 pt-5 pb-6"
          style={{
            background: `linear-gradient(160deg, ${c.vibeColor}, ${shade(c.vibeColor, -0.2)})`,
          }}
        >
          <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-white/40" />
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-white/80">{c.mood}</p>
          <div className="mt-1 flex items-end justify-between">
            <h1 className="max-w-[70%] text-[24px] font-extrabold leading-tight text-white">{c.name}</h1>
            <div className="text-right text-white">
              <div className="text-[28px] font-extrabold leading-none">{c.size}</div>
              <div className="mt-1 text-[10px] uppercase tracking-widest text-white/80">people</div>
            </div>
          </div>
        </div>

        {/* body */}
        <div className="px-5 py-5 pb-10">
          <p className="text-[14px] leading-relaxed" style={{ color: "#182045" }}>{c.blurb}</p>

          <div className="mt-5 grid grid-cols-3 gap-2">
            <Stat label="freshness" value={`${c.freshnessMin}m`} />
            <Stat label="distance" value={`${c.distanceMin}m`} />
            <Stat label="energy" value={`${c.energy}`} />
          </div>

          <div className="mt-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "#8B7E6B" }}>tags</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {c.tags.map((t: string) => (
                <span key={t} className="rounded-full px-3 py-1.5 text-[12px] font-semibold" style={{ background: "#EFE8D8", color: "#182045" }}>
                  {t}
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-[0.1em]" style={{ color: "#8B7E6B" }}>energy</span>
              <span className="text-[12px] font-bold" style={{ color: "#182045" }}>
                {c.energy < 40 ? "mellow" : c.energy < 75 ? "buzzing" : "peak"}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full" style={{ background: "#EFE8D8" }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${c.energy}%`, background: c.vibeColor }} />
            </div>
          </div>

          <button
            className="mt-6 w-full rounded-2xl py-3.5 text-[15px] font-bold text-white active:scale-[0.98]"
            style={{ background: "#FDC43E" }}
          >
            Get directions
          </button>
          <button
            className="mt-2 w-full rounded-2xl border bg-white py-3.5 text-[14px] font-bold"
            style={{ borderColor: "#182045", color: "#182045", borderWidth: 1.5 }}
          >
            Share anonymously
          </button>

          <div className="mt-4">
            <LockLine />
          </div>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl px-3 py-3 text-center" style={{ background: "#EFE8D8" }}>
      <div className="text-[20px] font-extrabold leading-none" style={{ color: "#182045" }}>{value}</div>
      <div className="mt-1.5 text-[10px] font-semibold uppercase tracking-widest" style={{ color: "#8B7E6B" }}>{label}</div>
    </div>
  );
}

function shade(hex: string, amt: number) {
  // amt -1..1, negative = darker
  const m = hex.replace("#", "").match(/.{2}/g);
  if (!m) return hex;
  const rgb = m.map((h) => Math.max(0, Math.min(255, Math.round(parseInt(h, 16) * (1 + amt)))));
  return `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}
