import { Fragment, memo, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Dimensions, PanResponder, Platform, Pressable, Text, View } from "react-native";
import * as Location from "expo-location";
import MapView, { Circle, Marker, type Region } from "react-native-maps";

import { stopTracking } from "../hooks/useTracking";
import { FilterModal } from "../components/FilterModal";
import { useClusters } from "../hooks/useClusters";
import { resetDevice } from "../hooks/useBootstrap";
import { useAppStore } from "../store/appStore";
import { absorbSmallClusters, mergeOverlappingClusters } from "../utils/mergeClusters";

const DEFAULT_REGION: Region = {
  latitude: 37.3279,
  longitude: 23.1438,
  latitudeDelta: 0.06,
  longitudeDelta: 0.06,
};

const LEAFLET_LIKE_MAP_STYLE = [
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ saturation: -20 }, { lightness: 12 }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ saturation: -40 }, { lightness: 14 }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#bcd5ea" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#4b5b66" }] },
] as const;

function formatDeviceCount(n: number): string {
  if (n < 1000) return String(n);
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  if (n < 1_000_000) return `${Math.round(n / 1000)}k`;
  return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}

function bubbleSize(count: number): number {
  if (count < 10) return 36;
  if (count < 100) return 44;
  return 54;
}

function bubbleFontSize(size: number): number {
  if (size >= 54) return 17;
  if (size >= 44) return 15;
  return 13;
}

type Tier = { r: number; g: number; b: number };
function colorForCount(count: number): Tier {
  if (count >= 100) return { r: 241, g: 128, b: 23 };
  if (count >= 10) return { r: 253, g: 156, b: 115 };
  return { r: 110, g: 204, b: 57 };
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

// Leaflet-style static cluster marker using native circles (Android-safe).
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
  const [tracks, setTracks] = useState(true);

  useEffect(() => {
    setTracks(true);
  }, [cluster_id, count]);

  useEffect(() => {
    if (!tracks) return;
    const id = setTimeout(() => setTracks(false), 250);
    return () => clearTimeout(id);
  }, [tracks]);

  const size = bubbleSize(count);
  const fontSize = bubbleFontSize(size);
  const tier = colorForCount(count);
  const outerRadiusM = (size / 2) * 1.18 * mPerPx;
  const mainRadiusM = (size / 2) * mPerPx;

  return (
    <Fragment>
      <Circle
        center={{ latitude, longitude }}
        radius={outerRadiusM}
        fillColor={rgba(tier, 0.45)}
        strokeColor="rgba(0,0,0,0)"
        strokeWidth={0}
      />
      <Circle
        center={{ latitude, longitude }}
        radius={mainRadiusM}
        fillColor={rgba(tier, 0.92)}
        strokeColor="#ffffff"
        strokeWidth={2}
      />
      <Marker
        key={`${cluster_id}-${count}`}
        coordinate={{ latitude, longitude }}
        anchor={{ x: 0.5, y: 0.5 }}
        centerOffset={{ x: 0, y: 0 }}
        tracksViewChanges={tracks}
        zIndex={1000}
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
              color: "#ffffff",
              fontWeight: "800",
              fontSize,
              lineHeight: Platform.OS === "android" ? fontSize + 2 : undefined,
              textAlign: "center",
              textAlignVertical: Platform.OS === "android" ? "center" : undefined,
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

const SlideToStop = memo(function SlideToStop({ onComplete }: { onComplete: () => Promise<void> }) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const knobSize = 44;
  const knobX = useRef(new Animated.Value(0)).current;
  const dragging = useRef(false);

  const maxX = Math.max(trackWidth - knobSize, 0);

  const resetKnob = () => {
    Animated.spring(knobX, {
      toValue: 0,
      useNativeDriver: false,
      bounciness: 0,
    }).start();
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
      onStartShouldSetPanResponder: () => !isSubmitting,
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 3,
      onPanResponderGrant: () => {
        if (isSubmitting) return;
        dragging.current = true;
        knobX.stopAnimation();
      },
      onPanResponderMove: (_, gesture) => {
        if (!dragging.current || isSubmitting) return;
        const next = Math.max(0, Math.min(maxX, gesture.dx));
        knobX.setValue(next);
      },
      onPanResponderRelease: (_, gesture) => {
        if (isSubmitting) return;
        dragging.current = false;
        const threshold = maxX * 0.8;
        if (gesture.dx >= threshold && maxX > 0) {
          Animated.timing(knobX, {
            toValue: maxX,
            duration: 120,
            useNativeDriver: false,
          }).start(async () => {
            setIsSubmitting(true);
            try {
              await onComplete();
            } finally {
              setIsSubmitting(false);
              knobX.setValue(0);
            }
          });
          return;
        }
        resetKnob();
      },
      onPanResponderTerminate: () => {
        dragging.current = false;
        resetKnob();
      },
    }),
    [isSubmitting, maxX, knobX, onComplete],
  );

  return (
    <View
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={{
        height: 52,
        borderRadius: 12,
        backgroundColor: "#F3C341",
        overflow: "hidden",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          color: "#182045",
          fontWeight: "800",
          textAlign: "center",
          letterSpacing: 0.2,
        }}
      >
        {isSubmitting ? "Stopping..." : "Slide to Stop Tracking"}
      </Text>
      <Animated.View
        {...panResponder.panHandlers}
        style={{
          position: "absolute",
          left: 4,
          top: 4,
          width: knobSize,
          height: knobSize,
          borderRadius: knobSize / 2,
          backgroundColor: "#182045",
          alignItems: "center",
          justifyContent: "center",
          opacity: isSubmitting ? 0.6 : 1,
          transform: [{ translateX: knobX }],
        }}
      >
        <Text style={{ color: "#FFFFFF", fontWeight: "900", fontSize: 18 }}>›</Text>
      </Animated.View>
    </View>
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
    const merged = mergeOverlappingClusters(clusters, {
      pxPerDegLat,
      pxPerDegLon,
      maxClusterRadiusPx: 48,
    });
    return absorbSmallClusters(merged, {
      pxPerDegLat,
      pxPerDegLon,
      minCount: 10,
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
        customMapStyle={LEAFLET_LIKE_MAP_STYLE as any}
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
          <SlideToStop onComplete={() => stopTracking("explicit_stop")} />
        </View>
      ) : null}

      <FilterModal visible={filtersOpen} onClose={() => setFiltersOpen(false)} />
    </View>
  );
}
