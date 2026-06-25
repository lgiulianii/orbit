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

function tint({ r, g, b }: Tier, amount: number): Tier {
  const t = Math.max(0, Math.min(1, amount));
  return {
    r: Math.round(r + (255 - r) * t),
    g: Math.round(g + (255 - g) * t),
    b: Math.round(b + (255 - b) * t),
  };
}

// Convert one screen pixel to meters at the current viewport. Used to keep
// the map-overlay Circle radii pixel-stable as the user zooms.
function metersPerPixel(latitudeDelta: number, windowHeight: number): number {
  // 1 degree of latitude ~= 111_000 meters.
  return (latitudeDelta * 111_000) / Math.max(windowHeight, 1);
}

// Static gradient-like blob: layered native circles for Android-stable visuals.
// No pulse animation, no changing radii, and no custom rounded marker views.
const ClusterBlob = memo(function ClusterBlob({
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
  const size = bubbleSize(count);
  const fontSize = bubbleFontSize(size);
  const tier = colorForCount(count);
  const innerTier = tint(tier, 0.18);
  const outerRadiusM = (size / 2) * 1.2 * mPerPx;
  const mainRadiusM = (size / 2) * mPerPx;
  const coreRadiusM = (size / 2) * 0.58 * mPerPx;

  return (
    <Fragment>
      <Circle
        center={{ latitude, longitude }}
        radius={outerRadiusM}
        fillColor={rgba(tier, 0.24)}
        strokeColor="rgba(0,0,0,0)"
        strokeWidth={0}
      />
      <Circle
        center={{ latitude, longitude }}
        radius={mainRadiusM}
        fillColor={rgba(tier, 0.88)}
        strokeColor="#182045"
        strokeWidth={1.25}
      />
      <Circle
        center={{ latitude, longitude }}
        radius={coreRadiusM}
        fillColor={rgba(innerTier, 0.94)}
        strokeColor="rgba(0,0,0,0)"
        strokeWidth={0}
      />
      <Marker
        key={`${cluster_id}-${count}`}
        coordinate={{ latitude, longitude }}
        anchor={{ x: 0.5, y: 0.5 }}
        centerOffset={{ x: 0, y: 0 }}
        tracksViewChanges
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
  const mapRef = useRef<MapView | null>(null);

  const isTrackingActive = useAppStore((s) => s.isTrackingActive);
  const { clusters } = useClusters(region);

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
  }, [clusters, region.latitudeDelta, region.longitudeDelta, winW, winH]);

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
          <ClusterBlob
            key={`blob-${c.cluster_id}`}
            cluster_id={c.cluster_id}
            latitude={c.latitude}
            longitude={c.longitude}
            count={c.device_count}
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
