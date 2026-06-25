import type { Cluster } from "@/lib/orbit-mock";
import athensMap from "@/assets/athens-map.jpg.asset.json";

type Props = {
  clusters: Cluster[];
  onSelect?: (id: string) => void;
  dim?: boolean;
  preview?: boolean;
};

/** Sharp Athens map background with animated cluster blobs on top. */
export function MapCanvas({ clusters, onSelect, dim, preview }: Props) {
  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* map image */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage: `url(${athensMap.url})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
      {/* subtle navy tint for legibility */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 25% 30%, rgba(61,117,144,0.06), transparent 45%)," +
            "radial-gradient(circle at 75% 70%, rgba(253,196,62,0.06), transparent 45%)," +
            "linear-gradient(180deg, rgba(24,32,69,0.15), rgba(24,32,69,0.25))",
        }}
      />

      {/* you-are-here */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <span className="relative block h-3 w-3 rounded-full" style={{ background: "#3D7590", boxShadow: "0 0 0 4px rgba(61,117,144,0.25), 0 0 0 8px rgba(61,117,144,0.12)" }} />
      </div>

      {/* clusters */}
      {clusters.map((c) => {
        const r = Math.max(22, Math.min(64, 16 + Math.sqrt(c.size) * 3.2));
        return (
          <button
            key={c.id}
            onClick={() => onSelect?.(c.id)}
            style={{ left: `${c.x}%`, top: `${c.y}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 transition ${dim ? "opacity-25" : "opacity-100"}`}
            aria-label={`${c.name}, ${c.size} people`}
          >
            <span className="relative block">
              {!preview && (
                <span
                  className="orbit-pulse absolute inset-0 rounded-full"
                  style={{ background: c.vibeColor, opacity: 0.35 }}
                />
              )}
              <span
                className="orbit-blob relative grid place-items-center rounded-full text-[11px] font-extrabold text-white"
                style={{
                  width: r, height: r,
                  background: c.vibeColor,
                  boxShadow: `0 0 0 3px rgba(255,255,255,0.85), 0 8px 22px ${c.vibeColor}66`,
                  filter: preview ? "blur(2px) saturate(0.6)" : undefined,
                }}
              >
                {preview ? "" : c.size}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
