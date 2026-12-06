import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import {
  fetchNearbyPlacesFromOSM,
  getCurrentLocationWithLabel,
  openGoogleMapsDirections,
  type GeoPoint,
  type NearbyPlace,
} from "@/services/aid";
import { settingsService } from "@/services/api";

type RadiusOption = 5 | 10 | 50;

const RADIUS_OPTIONS: { label: string; value: RadiusOption }[] = [
  { label: "5 km", value: 5 },
  { label: "10 km", value: 10 },
  { label: "No Filter", value: 50 },
];

const CATEGORY_ICON: Record<NearbyPlace["category"], string> = {
  hospital: "🏥",
  bank: "🏦",
  atm: "🏧",
};

interface NearbyPlacesViewProps {
  title: string;
  subtitle: string;
  amenities: ("hospital" | "bank" | "atm")[];
  emptyLabel: string;
  showEmergencyBanner?: boolean;
}

export function NearbyPlacesView({
  title,
  subtitle,
  amenities,
  emptyLabel,
  showEmergencyBanner = false,
}: NearbyPlacesViewProps) {
  const [location, setLocation] = useState<GeoPoint | null>(null);
  const [radiusKm, setRadiusKm] = useState<RadiusOption>(10);
  const [categoryFilter, setCategoryFilter] = useState<"all" | "bank" | "atm">("all");
  const [places, setPlaces] = useState<NearbyPlace[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNearby = useCallback(
    async (targetRadius: RadiusOption, overrideCoords?: GeoPoint) => {
      setLoading(true);
      setError(null);
      try {
        let loc = overrideCoords;
        if (!loc) {
          const settings = await settingsService.get().catch(() => null);
          loc = await getCurrentLocationWithLabel(
            settings?.geofence_center_lat ?? 23.412,
            settings?.geofence_center_lng ?? 85.44,
          );
        }
        setLocation(loc);

        const found = await fetchNearbyPlacesFromOSM({
          latitude: loc.latitude,
          longitude: loc.longitude,
          radiusKm: targetRadius,
          amenities,
        });
        setPlaces(found);
        setSelectedId(found[0]?.id ?? null);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load nearby places",
        );
      } finally {
        setLoading(false);
      }
    },
    [amenities],
  );

  useEffect(() => {
    loadNearby(radiusKm);
  }, [loadNearby, radiusKm]);

  const visiblePlaces = useMemo(() => {
    if (amenities.length <= 1 || categoryFilter === "all") return places;
    return places.filter((p) => p.category === categoryFilter);
  }, [amenities.length, categoryFilter, places]);

  const plottedMarkers = useMemo(() => {
    if (!location) return [];
    const maxRangeKm = Math.max(
      radiusKm,
      visiblePlaces[visiblePlaces.length - 1]?.distanceKm ?? 5,
    );
    return visiblePlaces.slice(0, 12).map((place) => {
      const dyKm = (place.latitude - location.latitude) * 111;
      const dxKm = (place.longitude - location.longitude) * 102;
      const scale = 95 / Math.max(1, maxRangeKm);
      const left = 120 + Math.max(-105, Math.min(105, dxKm * scale));
      const top = 100 + Math.max(-85, Math.min(85, -dyKm * scale));
      return { place, left, top };
    });
  }, [location, visiblePlaces, radiusKm]);

  const nearestPlace = visiblePlaces[0] ?? null;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>

        {/* Current Location Card */}
        <View style={styles.locationCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.locationLabel}>CURRENT GPS LOCATION</Text>
            <Text style={styles.locationValue}>
              📍 {location?.label ?? "Detecting GPS..."}
            </Text>
            {location && (
              <Text style={styles.coordsText}>
                {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
              </Text>
            )}
          </View>
          <TouchableOpacity
            style={styles.refreshBtn}
            onPress={() => loadNearby(radiusKm)}
          >
            <Text style={styles.refreshBtnText}>Refresh</Text>
          </TouchableOpacity>
        </View>

        {/* Emergency Mode Integration Banner (Hospital Aid) */}
        {showEmergencyBanner && (
          <TouchableOpacity
            style={styles.emergencyBanner}
            onPress={() =>
              router.push({
                pathname: "/emergency",
                params: {
                  lat: location ? String(location.latitude) : "",
                  lng: location ? String(location.longitude) : "",
                  locationName: location?.label ?? "",
                  nearestHospital: nearestPlace?.name ?? "",
                },
              })
            }
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.emergencyTitle}>🚨 Emergency Mode</Text>
              <Text style={styles.emergencySub}>
                Select injury & severity for instant first-aid & 108/112 help
              </Text>
            </View>
            <Text style={styles.emergencyArrow}>Open ›</Text>
          </TouchableOpacity>
        )}

        {/* Radius Filter */}
        <View style={styles.filterRow}>
          {RADIUS_OPTIONS.map((opt) => {
            const active = radiusKm === opt.value;
            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setRadiusKm(opt.value)}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    active && { color: "#021a0b" },
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {amenities.length > 1 && (
          <View style={styles.filterRow}>
            {(["all", "bank", "atm"] as const).map((cat) => {
              const active = categoryFilter === cat;
              const label =
                cat === "all" ? "All Services" : cat === "bank" ? "🏦 Banks" : "🏧 ATMs";
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                  onPress={() => setCategoryFilter(cat)}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      active && { color: "#021a0b" },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Interactive Map Radar Visualization */}
        <View style={styles.mapCard}>
          <Text style={styles.mapCardTitle}>
            Interactive OpenStreetMap Radar ({visiblePlaces.length} found)
          </Text>
          <View style={styles.radarBox}>
            <View style={styles.radarRingOuter} />
            <View style={styles.radarRingInner} />
            <View style={styles.userPin}>
              <Text style={styles.userPinText}>🔵</Text>
            </View>
            {plottedMarkers.map(({ place, left, top }) => {
              const isSelected = place.id === selectedId;
              return (
                <TouchableOpacity
                  key={place.id}
                  style={[
                    styles.markerPin,
                    { left, top },
                    isSelected && styles.markerPinSelected,
                  ]}
                  onPress={() => setSelectedId(place.id)}
                >
                  <Text style={styles.markerEmoji}>
                    {CATEGORY_ICON[place.category]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Results */}
        {loading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator color="#4ade80" size="large" />
            <Text style={styles.loadingText}>
              Querying OpenStreetMap Overpass API...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={() => loadNearby(radiusKm)}
            >
              <Text style={styles.retryBtnText}>Retry Search</Text>
            </TouchableOpacity>
          </View>
        ) : visiblePlaces.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>{emptyLabel}</Text>
            <TouchableOpacity
              style={[styles.retryBtn, { marginTop: 12 }]}
              onPress={() =>
                loadNearby(radiusKm, {
                  latitude: 19.076,
                  longitude: 72.8777,
                  label: "Mumbai (Sample City)",
                  isFallback: true,
                })
              }
            >
              <Text style={styles.retryBtnText}>Test with Sample City (Mumbai)</Text>
            </TouchableOpacity>
          </View>
        ) : (
          visiblePlaces.map((place) => {
            const isSelected = place.id === selectedId;
            return (
              <TouchableOpacity
                key={place.id}
                style={[styles.placeCard, isSelected && styles.placeCardActive]}
                onPress={() => setSelectedId(place.id)}
              >
                <View style={styles.placeHeader}>
                  <Text style={styles.placeIcon}>
                    {CATEGORY_ICON[place.category]}
                  </Text>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.placeName}>{place.name}</Text>
                    <Text style={styles.placeMeta}>
                      {place.category.toUpperCase()} • {place.distanceKm} km • ~
                      {place.etaMinutes} mins drive
                    </Text>
                    {place.address && (
                      <Text style={styles.placeAddress}>{place.address}</Text>
                    )}
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.directionsBtn}
                  onPress={() =>
                    openGoogleMapsDirections(place.latitude, place.longitude).catch(
                      (err) =>
                        setError(
                          err instanceof Error
                            ? err.message
                            : "Unable to open Google Maps",
                        ),
                    )
                  }
                >
                  <Text style={styles.directionsBtnText}>
                    Get Directions in Google Maps ›
                  </Text>
                </TouchableOpacity>
              </TouchableOpacity>
            );
          })
        )}
      </ScrollView>

      <BottomNav active="/dashboard" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08" },
  content: { padding: 20, paddingBottom: 110 },
  back: { color: "#84cc16", fontSize: 16, marginBottom: 12 },
  title: { color: "white", fontSize: 30, fontWeight: "800" },
  subtitle: { color: "#9ca3af", fontSize: 13, marginTop: 4, marginBottom: 16 },
  locationCard: {
    backgroundColor: "#111f16",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  locationLabel: { color: "#84cc16", fontSize: 11, fontWeight: "700" },
  locationValue: { color: "white", fontSize: 15, fontWeight: "700", marginTop: 4 },
  coordsText: { color: "#6b7280", fontSize: 12, marginTop: 2 },
  refreshBtn: {
    backgroundColor: "#1b3324",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  refreshBtnText: { color: "#4ade80", fontWeight: "700", fontSize: 13 },
  emergencyBanner: {
    backgroundColor: "#3a1414",
    borderWidth: 1,
    borderColor: "#cf4242",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  emergencyTitle: { color: "#ff6b6b", fontSize: 16, fontWeight: "800" },
  emergencySub: { color: "#fca5a5", fontSize: 12, marginTop: 2 },
  emergencyArrow: { color: "white", fontWeight: "700", marginLeft: 8 },
  filterRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  filterChip: {
    flex: 1,
    backgroundColor: "#111f16",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  filterChipActive: { backgroundColor: "#84cc16" },
  filterChipText: { color: "white", fontWeight: "700", fontSize: 13 },
  mapCard: {
    backgroundColor: "#111f16",
    borderRadius: 18,
    padding: 14,
    marginBottom: 16,
    alignItems: "center",
  },
  mapCardTitle: {
    color: "#84cc16",
    fontWeight: "700",
    fontSize: 13,
    alignSelf: "flex-start",
    marginBottom: 10,
  },
  radarBox: {
    width: 260,
    height: 220,
    borderRadius: 16,
    backgroundColor: "#09140d",
    borderWidth: 1,
    borderColor: "#1b3324",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
    overflow: "hidden",
  },
  radarRingOuter: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 95,
    borderWidth: 1,
    borderColor: "rgba(132,204,22,0.25)",
  },
  radarRingInner: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 1,
    borderColor: "rgba(132,204,22,0.35)",
  },
  userPin: { position: "absolute", left: 121, top: 101 },
  userPinText: { fontSize: 16 },
  markerPin: {
    position: "absolute",
    padding: 2,
    borderRadius: 12,
  },
  markerPinSelected: {
    backgroundColor: "rgba(74,222,128,0.35)",
  },
  markerEmoji: { fontSize: 18 },
  loadingBox: { padding: 30, alignItems: "center" },
  loadingText: { color: "#9ca3af", marginTop: 10 },
  errorCard: {
    backgroundColor: "#2a0f0f",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
  },
  errorText: { color: "#fca5a5", textAlign: "center", marginBottom: 10 },
  retryBtn: {
    backgroundColor: "#4ade80",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  retryBtnText: { color: "#021a0b", fontWeight: "700" },
  emptyCard: {
    backgroundColor: "#111f16",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
  },
  emptyText: { color: "#9ca3af", textAlign: "center" },
  placeCard: {
    backgroundColor: "#111f16",
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#1b3324",
  },
  placeCardActive: {
    borderColor: "#4ade80",
  },
  placeHeader: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  placeIcon: { fontSize: 28 },
  placeName: { color: "white", fontSize: 17, fontWeight: "700" },
  placeMeta: { color: "#4ade80", fontSize: 13, fontWeight: "600", marginTop: 3 },
  placeAddress: { color: "#9ca3af", fontSize: 12, marginTop: 3 },
  directionsBtn: {
    marginTop: 12,
    backgroundColor: "#1b3324",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  directionsBtnText: { color: "#84cc16", fontWeight: "700", fontSize: 14 },
});
