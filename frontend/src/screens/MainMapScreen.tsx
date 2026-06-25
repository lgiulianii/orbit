import { Fragment, memo, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Dimensions, Pressable, Text, View } from "react-native";
import * as Location from "expo-location";
import MapView, { Circle, Marker, type Region } from "react-native-maps";

import { stopTracking } from "../hooks/useTracking";
import { FilterModal } from "../components/FilterModal";
import { useClusters } from "../hooks/useClusters";
import { resetDevice } from "../hooks/useBootstrap";
import { useAppStore } from "../store/appStore";
import { mergeOverlappingClusters } from "../utils/mergeClusters";

const DEFAULT_REGION: Region = {
  latitude: 37.3279,
  longitude: 23.1438,
  latitudeDelta: 0.06,
  longitudeDelta: 0.06,
};

function formatDeviceCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

// Bubble diameter scales as sqrt(count) so the visual *area* is roughly
// proportional to the number of devices. Range ~36px (2 devices) -> ~140px.
function bubbleSize(count: number): number {
  const min = 36;
  const max = 140;
  const raw = 24 + Math.sqrt(count) * 8;
  return Math.round(Math.max(min, Math.min(max, raw)));
}

function bubbleFontSize(size: number): number {
  if (size >= 90) return 18;
  if (size >= 60) return 16;
  if (size >= 45) return 14;
  return 12;
}

// Color tier by device count. Cool -> warm as density grows.
type Tier = { r: number; g: number; b: number };
function colorForCount(count: number): Tier {
  if (count >= 100) return { r: 235, g: 87, b: 87 };   // hot red
  if (count >= 30)  return { r: 242, g: 153, b: 74 };  // orange
  if (count >= 10)  return { r: 253, g: 196, b: 62 };  // yellow
  if (count >= 4)   return { r: 111, g: 207, b: 151 }; // green
  return { r: 79, g: 183, b: 201 };                    // teal
}
function rgba({ r, g, b }: Tier, a: number): string {
  return `rgba(${r},${g},${b},${a.toFixed(3)})`;
}

// Convert one screen pixel to meters at the current viewport. Used to keep
// the map-overlay Circle radii pixel-stable as the user zooms.
function metersPerPixel(latitudeDelta: number, windowHeight: number): number {
  // 1 degree of latitude ~= 111_000 meters.
  return (latitudeDelta * 111_000) / Math.max(windowHeight, 1);
}

// Bubble = three primitives, NOT a custom-View marker (Android snapshot of a
// borderRadius View clips slices off the circle — "quarter-sphere" glitch).
//   1. <Circle> halo  — animated expanding ring fading to transparent (pulse)
//   2. <Circle> disc  — solid colored body, color tier by count
//   3. <Marker> text  — count label on transparent background, no borderRadius
// All three render via the native map renderer, no bitmap snapshot of
// rounded views = no Android clipping artifact.
//
// Split into two components so the pulse tick (~16 FPS) only re-renders the
// halo Circles. The static body (disc + text) is memoized and skips renders
// unless its own props change — critical for perf with many clusters.

const ClusterHalo = memo(function ClusterHalo({
  latitude,
  longitude,
  count,
  pulse,
  mPerPx,
}: {
  latitude: number;
  longitude: number;
  count: number;
  pulse: number;
  mPerPx: number;
}) {
  const tier = colorForCount(count);
  const discRadiusM = (bubbleSize(count) / 2) * mPerPx;
  const haloRadiusM = discRadiusM * (1 + pulse * 0.7);
  const haloAlpha = 0.45 * (1 - pulse);
  return (
    <Circle
      center={{ latitude, longitude }}
      radius={haloRadiusM}
      fillColor={rgba(tier, haloAlpha)}
      strokeColor="rgba(0,0,0,0)"
      strokeWidth={0}
    />
  );
});

const ClusterBody = memo(function ClusterBody({
  latitude,
  longitude,
  count,
  cluster_id,
  mPerPx,
}: {
  latitude: number;
  longitude: number;
  count: number;
  cluster_id: string;
  mPerPx: number;
}) {
  // tracksViewChanges starts true so the marker snapshots the <Text> once
  // layout settles — on Android, leaving it false from mount means the
  // bitmap is captured before children are laid out, so the count label
  // never appears. We flip it off shortly after to stop wasteful re-snaps.
  //
  // CRITICAL: re-arm tracks whenever the displayed count changes. The
  // cluster merger reuses cluster_id of the first item but rewrites
  // device_count to the sum, so the same React instance can suddenly
  // carry a totally different number. Without re-arming, the cached
  // bitmap keeps showing the stale count (Android "wrong number" /
  // iOS "empty circle").
  const [tracks, setTracks] = useState(true);

  useEffect(() => {
    setTracks(true);
  }, [count]);

  useEffect(() => {
    if (!tracks) return;
    const id = setTimeout(() => setTracks(false), 700);
    return () => clearTimeout(id);
  }, [tracks]);

  const size = bubbleSize(count);
  const fontSize = bubbleFontSize(size);
  const tier = colorForCount(count);
  const discRadiusM = (size / 2) * mPerPx;

  return (
    <Fragment>
      <Circle
        center={{ latitude, longitude }}
        radius={discRadiusM}
        fillColor={rgba(tier, 0.92)}
        strokeColor="#182045"
        strokeWidth={1.5}
      />
      <Marker
        key={cluster_id}
        coordinate={{ latitude, longitude }}
        anchor={{ x: 0.5, y: 0.5 }}
        centerOffset={{ x: 0, y: 0 }}
        tracksViewChanges={tracks}
        title={`${count} devices nearby`}
      >
        <View
          collapsable={false}
          style={{
            minWidth: 36,
            minHeight: 22,
            paddingHorizontal: 6,
            paddingVertical: 3,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "transparent",
          }}
        >
          <Text
            allowFontScaling={false}
            style={{
              color: "#182045",
              fontWeight: "800",
              fontSize,
              fontVariant: ["tabular-nums"],
              includeFontPadding: false,
              textShadowColor: "rgba(255,255,255,0.55)",
              textShadowOffset: { width: 0, height: 0 },
              textShadowRadius: 2,
            }}
          >
            {formatDeviceCount(count)}
          </Text>
        </View>
      </Marker>
    </Fragment>
  );
});

export function MainMapScreen() {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [region, setRegion] = useState<Region>(DEFAULT_REGION);
  const [hasLocationPermission, setHasLocationPermission] = useState<boolean | null>(null);
  const [pulse, setPulse] = useState(0);
  const mapRef = useRef<MapView | null>(null);

  const isTrackingActive = useAppStore((s) => s.isTrackingActive);
  const { clusters } = useClusters(region);

  // One shared pulse driver for every halo on screen. ~16 FPS sawtooth over
  // 900 ms gives a snappy ripple without hammering the bridge.
  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      setPulse(((Date.now() - start) / 900) % 1);
    }, 60);
    return () => clearInterval(id);
  }, []);

  const { width: winW, height: winH } = Dimensions.get("window");
  const mPerPx = metersPerPixel(region.latitudeDelta, winH);

  const renderClusters = useMemo(() => {
    const pxPerDegLon = winW / Math.max(region.longitudeDelta, 1e-6);
    const pxPerDegLat = winH / Math.max(region.latitudeDelta, 1e-6);
    return mergeOverlappingClusters(clusters, {
      pxPerDegLat,
      pxPerDegLon,
      radiusForCount: (n) => bubbleSize(n) / 2,
      paddingPx: 6,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clusters, region.latitudeDelta, region.longitudeDelta]);

  useEffect(() => {
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setHasLocationPermission(false);
        return;
      }
      setHasLocationPermission(true);
      try {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const next: Region = {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          latitudeDelta: 0.06,
          longitudeDelta: 0.06,
        };
        setRegion(next);
        mapRef.current?.animateToRegion(next, 600);
      } catch (err) {
        console.warn("[orbit] getCurrentPosition failed", err);
      }
    })();
  }, []);

  const confirmReset = () => {
    Alert.alert(
      "Reset device",
      "This deletes onboarding, sessions and all stored data for this device. Continue?",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Reset",
          style: "destructive",
          onPress: async () => {
            try {
              await resetDevice();
            } catch (err) {
              Alert.alert("Reset failed", (err as Error).message);
            }
          },
        },
      ],
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: "#182045" }}>
      <MapView
        ref={mapRef}
        style={{ flex: 1 }}
        initialRegion={DEFAULT_REGION}
        showsUserLocation={!!hasLocationPermission}
        showsMyLocationButton
        onRegionChangeComplete={setRegion}
      >
        {renderClusters.map((c) => (
          <ClusterBody
            key={`b-${c.cluster_id}`}
            cluster_id={c.cluster_id}
            latitude={c.latitude}
            longitude={c.longitude}
            count={c.device_count}
            mPerPx={mPerPx}
          />
        ))}
        {renderClusters.map((c) => (
          <ClusterHalo
            key={`h-${c.cluster_id}`}
            latitude={c.latitude}
            longitude={c.longitude}
            count={c.device_count}
            pulse={pulse}
            mPerPx={mPerPx}
          />
        ))}
      </MapView>

      <View
        style={{
          position: "absolute",
          top: 24,
          left: 16,
          right: 16,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <View style={{ backgroundColor: "rgba(24,32,69,0.9)", borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 }}>
          <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>Orbit</Text>
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Pressable
            onPress={confirmReset}
            style={{ backgroundColor: "#B23A48", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}
          >
            <Text style={{ color: "#FFFFFF", fontWeight: "700" }}>Reset</Text>
          </Pressable>
          <Pressable
            onPress={() => setFiltersOpen(true)}
            style={{ backgroundColor: "#FFFFFF", borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 }}
          >
            <Text style={{ color: "#182045", fontWeight: "700" }}>Filters</Text>
          </Pressable>
        </View>
      </View>

      {isTrackingActive ? (
        <View style={{ position: "absolute", left: 16, right: 16, bottom: 24, backgroundColor: "#FFFFFF", borderRadius: 14, padding: 14 }}>
          <Text style={{ color: "#182045", marginBottom: 10, fontWeight: "700" }}>Tracking active</Text>
          <Pressable
            onPress={() => stopTracking("explicit_stop")}
            style={{ backgroundColor: "#FDC43E", borderRadius: 10, paddingVertical: 12, alignItems: "center" }}
          >
            <Text style={{ color: "#182045", fontWeight: "800" }}>Stop Tracking</Text>
          </Pressable>
        </View>
      ) : null}

      <FilterModal visible={filtersOpen} onClose={() => setFiltersOpen(false)} />
    </View>
  );
}
