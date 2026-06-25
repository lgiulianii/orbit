import type { ClusterDto } from "../hooks/useClusters";

export type RenderableCluster = ClusterDto;

/**
 * Greedy iterative merger: any two clusters whose visual circles overlap on
 * screen are merged into one. We compute screen distance from lat/lon using
 * the visible region delta + viewport pixel dimensions. Position of the
 * merged cluster is the device-count-weighted centroid; counts are summed.
 *
 * O(n^2) per merge pass; runs until no overlapping pair remains. The cluster
 * count from the backend is capped at 200, so this stays cheap.
 */
export function mergeOverlappingClusters(
  clusters: ClusterDto[],
  options: {
    pxPerDegLat: number;
    pxPerDegLon: number;
    radiusForCount: (count: number) => number;
    paddingPx?: number;
  },
): RenderableCluster[] {
  const { pxPerDegLat, pxPerDegLon, radiusForCount, paddingPx = 4 } = options;
  if (clusters.length < 2) return clusters.slice();

  const arr: RenderableCluster[] = clusters.map((c) => ({ ...c }));

  let merged = true;
  while (merged) {
    merged = false;
    outer: for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i];
        const b = arr[j];
        const dx = (a.longitude - b.longitude) * pxPerDegLon;
        const dy = (b.latitude - a.latitude) * pxPerDegLat;
        const dist = Math.hypot(dx, dy);
        const ra = radiusForCount(a.device_count);
        const rb = radiusForCount(b.device_count);
        if (dist < ra + rb + paddingPx) {
          const total = a.device_count + b.device_count;
          const mergedLat =
            (a.latitude * a.device_count + b.latitude * b.device_count) / total;
          const mergedLon =
            (a.longitude * a.device_count + b.longitude * b.device_count) / total;
          arr[i] = {
            cluster_id: `m-${mergedLat.toFixed(5)}-${mergedLon.toFixed(5)}-${total}`,
            device_count: total,
            latitude: mergedLat,
            longitude: mergedLon,
          };
          arr.splice(j, 1);
          merged = true;
          break outer;
        }
      }
    }
  }

  return arr;
}
