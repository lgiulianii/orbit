import type { ClusterDto } from "../hooks/useClusters";

export type RenderableCluster = ClusterDto;

/**
 * Greedy iterative merger: any two clusters closer than a fixed pixel radius
 * are merged into one. This mirrors Leaflet.markercluster behavior where
 * clustering is based on screen-space proximity (maxClusterRadius), not
 * marker visual size.
 *
 * O(n^2) per merge pass; runs until no overlapping pair remains. The cluster
 * count from the backend is capped at 200, so this stays cheap.
 */
export function mergeOverlappingClusters(
  clusters: ClusterDto[],
  options: {
    pxPerDegLat: number;
    pxPerDegLon: number;
    maxClusterRadiusPx?: number;
  },
): RenderableCluster[] {
  const { pxPerDegLat, pxPerDegLon, maxClusterRadiusPx = 46 } = options;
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
        if (dist <= maxClusterRadiusPx) {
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

  // Guarantee unique keys even when rounded centroid/count collide.
  return arr.map((c, idx) => ({ ...c, cluster_id: `${c.cluster_id}-${idx}` }));
}

export function absorbSmallClusters(
  clusters: ClusterDto[],
  options: {
    pxPerDegLat: number;
    pxPerDegLon: number;
    minCount: number;
    maxAbsorbDistancePx?: number;
  },
): RenderableCluster[] {
  const { pxPerDegLat, pxPerDegLon, minCount, maxAbsorbDistancePx = 90 } = options;
  if (clusters.length < 2) return clusters.slice();

  const arr: RenderableCluster[] = clusters.map((c) => ({ ...c }));

  while (arr.length > 1) {
    let changed = false;

    for (let smallIdx = arr.length - 1; smallIdx >= 0; smallIdx--) {
      const s = arr[smallIdx];
      if (s.device_count >= minCount) continue;

      let targetIdx = -1;
      let bestDist = Number.POSITIVE_INFINITY;
      let targetMeetsMin = false;

      for (let i = 0; i < arr.length; i++) {
        if (i === smallIdx) continue;
        const t = arr[i];
        const dx = (s.longitude - t.longitude) * pxPerDegLon;
        const dy = (t.latitude - s.latitude) * pxPerDegLat;
        const dist = Math.hypot(dx, dy);
        if (dist > maxAbsorbDistancePx) continue;

        const meetsMin = t.device_count >= minCount;
        if (
          targetIdx === -1 ||
          (meetsMin && !targetMeetsMin) ||
          (meetsMin === targetMeetsMin && dist < bestDist)
        ) {
          targetIdx = i;
          bestDist = dist;
          targetMeetsMin = meetsMin;
        }
      }

      if (targetIdx === -1) continue;

      const t = arr[targetIdx];
      const total = t.device_count + s.device_count;
      const mergedLat =
        (t.latitude * t.device_count + s.latitude * s.device_count) / total;
      const mergedLon =
        (t.longitude * t.device_count + s.longitude * s.device_count) / total;

      arr[targetIdx] = {
        cluster_id: `a-${mergedLat.toFixed(5)}-${mergedLon.toFixed(5)}-${total}`,
        device_count: total,
        latitude: mergedLat,
        longitude: mergedLon,
      };
      arr.splice(smallIdx, 1);
      changed = true;
    }

    if (!changed) break;
  }

  return arr.map((c, idx) => ({ ...c, cluster_id: `${c.cluster_id}-${idx}` }));
}
