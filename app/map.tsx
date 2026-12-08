import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import { IndiaMapFrame, type MapBridgeEvent } from "@/components/IndiaMapFrame";
import { alertsService, settingsService } from "@/services/api";
import {
  INDIA_CENTER,
  INDIA_FARM_REGIONS,
  computePolygonAreaHectares,
  computePolygonCentroid,
  createSampleFieldPolygon,
  isPointInPolygon,
  spawnMovingAnimalsAround,
  stepMovingAnimals,
  type IndiaFarmRegion,
  type MovingFarmAnimal,
} from "@/services/geofence";
import type { GeoCoordinate } from "@/services/types";

const MONO = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});

export default function MapScreen() {
  const [mode, setMode] = useState<"select_region" | "outline">("select_region");
  const [mapStyle, setMapStyle] = useState<"street" | "satellite">("street");
  const [selectedRegionName, setSelectedRegionName] = useState("All India");
  const [view, setView] = useState({
    key: "india-init",
    latitude: INDIA_CENTER.latitude,
    longitude: INDIA_CENTER.longitude,
    zoom: INDIA_CENTER.zoom,
  });

  const [farmCenter, setFarmCenter] = useState<GeoCoordinate>({
    latitude: 23.412,
    longitude: 85.44,
  });
  const [polygon, setPolygon] = useState<GeoCoordinate[]>([]);
  const [animals, setAnimals] = useState<MovingFarmAnimal[]>([]);
  const [isMoving, setIsMoving] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(
    "Tap any state/region in India to zoom in, outline a field, and track moving animals.",
  );
  const [error, setError] = useState<string | null>(null);

  // Re-evaluate all animal inside/outside flags whenever polygon changes
  const syncAnimalContainment = useCallback(
    (nextPoly: GeoCoordinate[], list: MovingFarmAnimal[]) =>
      list.map((a) => ({
        ...a,
        inside: isPointInPolygon(a.latitude, a.longitude, nextPoly),
      })),
    [],
  );

  // Live animal movement loop
  useEffect(() => {
    if (!isMoving || animals.length === 0) return;
    const timer = setInterval(() => {
      setAnimals((prev) =>
        stepMovingAnimals(prev, farmCenter.latitude, farmCenter.longitude, polygon),
      );
    }, 1500);
    return () => clearInterval(timer);
  }, [animals.length, farmCenter.latitude, farmCenter.longitude, isMoving, polygon]);

  const selectFarmSpot = useCallback(
    (lat: number, lng: number, label: string, zoom = 16) => {
      setError(null);
      const nextCenter = { latitude: lat, longitude: lng };
      const samplePoly = createSampleFieldPolygon(lat, lng);
      setFarmCenter(nextCenter);
      setPolygon(samplePoly);
      setAnimals(spawnMovingAnimalsAround(lat, lng, samplePoly));
      setSelectedRegionName(label);
      setMode("outline");
      setView({
        key: `${lat.toFixed(5)},${lng.toFixed(5)},${zoom},${Date.now()}`,
        latitude: lat,
        longitude: lng,
        zoom,
      });
      setStatusMsg(
        `Focused ${label} (${lat.toFixed(4)}°, ${lng.toFixed(4)}°). Tap map to add/adjust corners or watch moving animals.`,
      );
    },
    [],
  );

  const handleRegionChipPress = (region: IndiaFarmRegion) => {
    if (region.id === "india") {
      setMode("select_region");
      setSelectedRegionName("All India");
      setView({
        key: `india-${Date.now()}`,
        latitude: INDIA_CENTER.latitude,
        longitude: INDIA_CENTER.longitude,
        zoom: INDIA_CENTER.zoom,
      });
      setStatusMsg("Showing Map of India. Tap any pin or location to select a farm.");
      return;
    }
    selectFarmSpot(
      region.latitude,
      region.longitude,
      `${region.name}, ${region.state}`,
      region.zoom,
    );
  };

  const handleMapEvent = useCallback(
    (event: MapBridgeEvent) => {
      if (event.type === "mapError") {
        setError(event.message ?? "Map failed to load.");
        return;
      }

      if (
        event.type === "regionClicked" &&
        typeof event.latitude === "number" &&
        typeof event.longitude === "number"
      ) {
        const reg = INDIA_FARM_REGIONS.find((r) => r.id === event.regionId);
        const label = reg ? `${reg.name}, ${reg.state}` : "Selected Farm";
        selectFarmSpot(event.latitude, event.longitude, label, 16);
        return;
      }

      if (
        event.type === "mapClick" &&
        typeof event.latitude === "number" &&
        typeof event.longitude === "number"
      ) {
        const lat = event.latitude;
        const lng = event.longitude;

        if (mode === "select_region") {
          selectFarmSpot(lat, lng, "Custom India Farm", 16);
          return;
        }

        // Outline mode: add vertex to polygon
        const nextPt = { latitude: lat, longitude: lng };
        setPolygon((prev) => {
          const nextPoly = [...prev, nextPt];
          setAnimals((currAnimals) =>
            currAnimals.length === 0
              ? spawnMovingAnimalsAround(lat, lng, nextPoly)
              : syncAnimalContainment(nextPoly, currAnimals),
          );
          return nextPoly;
        });
        setStatusMsg(
          `Added boundary vertex (${lat.toFixed(5)}°, ${lng.toFixed(5)}°).`,
        );
      }
    },
    [mode, selectFarmSpot, syncAnimalContainment],
  );

  const handleAutoSampleField = () => {
    const center =
      computePolygonCentroid(polygon) ?? farmCenter;
    const sample = createSampleFieldPolygon(center.latitude, center.longitude);
    setPolygon(sample);
    setAnimals((curr) =>
      curr.length === 0
        ? spawnMovingAnimalsAround(center.latitude, center.longitude, sample)
        : syncAnimalContainment(sample, curr),
    );
    setMode("outline");
    setStatusMsg("Outlined 4-corner sample farm field.");
  };

  const handleUndoVertex = () => {
    setPolygon((prev) => {
      const next = prev.slice(0, -1);
      setAnimals((curr) => syncAnimalContainment(next, curr));
      return next;
    });
  };

  const handleClearOutline = () => {
    setPolygon([]);
    setAnimals((curr) => syncAnimalContainment([], curr));
    setStatusMsg("Outline cleared. Tap corners on the map to draw a new field.");
  };

  const handleRespawnAnimals = () => {
    const center = computePolygonCentroid(polygon) ?? farmCenter;
    setAnimals(spawnMovingAnimalsAround(center.latitude, center.longitude, polygon));
    setStatusMsg("Respawned 6 moving farm animals around the outlined field.");
  };

  const handleSaveToSupabase = async () => {
    setError(null);
    const centroid = computePolygonCentroid(polygon) ?? farmCenter;
    try {
      await settingsService.update({
        geofence_center_lat: Number(centroid.latitude.toFixed(6)),
        geofence_center_lng: Number(centroid.longitude.toFixed(6)),
        geofence_polygon: polygon,
      });
      setStatusMsg(
        `Saved ${polygon.length}-point outline (${centroid.latitude.toFixed(4)}°, ${centroid.longitude.toFixed(4)}°) to Supabase.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save geofence outline",
      );
    }
  };

  const handleLogBreachAlert = async () => {
    setError(null);
    const outsideAnimals = animals.filter((a) => !a.inside);
    if (outsideAnimals.length === 0) return;
    try {
      const first = outsideAnimals[0];
      await alertsService.createTestAlert({
        animal: first.species,
        icon: first.icon,
        count: outsideAnimals.length,
        severity: "Critical",
        zone_name: "Zone A",
        location: `${outsideAnimals.map((a) => a.name).join(", ")} outside outlined fence`,
        source: "geofence",
      });
      setStatusMsg(
        `Logged GeoFence breach alert for ${outsideAnimals.length} animal(s) outside the field.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to log breach alert",
      );
    }
  };

  const insideAnimals = useMemo(() => animals.filter((a) => a.inside), [animals]);
  const outsideAnimals = useMemo(() => animals.filter((a) => !a.inside), [animals]);
  const centroid = useMemo(() => computePolygonCentroid(polygon), [polygon]);
  const areaHectares = useMemo(() => computePolygonAreaHectares(polygon), [polygon]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.kicker}>INDIA GEOFENCE // POLYGON ENGINE</Text>
            <Text style={styles.title}>Live Farm Map</Text>
          </View>
          <TouchableOpacity
            style={styles.layerBtn}
            onPress={() =>
              setMapStyle((s) => (s === "street" ? "satellite" : "street"))
            }
          >
            <Ionicons name="layers-outline" size={14} color="#4ade80" />
            <Text style={styles.layerBtnText}>
              {mapStyle === "street" ? "SATELLITE" : "STREET"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* India Farm Region Selector */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.regionRow}
        >
          {INDIA_FARM_REGIONS.map((reg) => {
            const active =
              (reg.id === "india" && selectedRegionName === "All India") ||
              selectedRegionName.startsWith(reg.name);
            return (
              <TouchableOpacity
                key={reg.id}
                style={[styles.regionChip, active && styles.regionChipActive]}
                onPress={() => handleRegionChipPress(reg)}
              >
                <Text
                  style={[
                    styles.regionChipText,
                    active && { color: "#021a0b" },
                  ]}
                >
                  {reg.id === "india" ? "🇮🇳 All India" : `${reg.name} (${reg.state})`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Mode Switcher */}
        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[
              styles.modeBtn,
              mode === "select_region" && styles.modeBtnActive,
            ]}
            onPress={() => {
              setMode("select_region");
              setView({
                key: `india-reset-${Date.now()}`,
                latitude: INDIA_CENTER.latitude,
                longitude: INDIA_CENTER.longitude,
                zoom: INDIA_CENTER.zoom,
              });
              setSelectedRegionName("All India");
              setStatusMsg("India Map View: Tap anywhere on India to pick a farm location.");
            }}
          >
            <Text
              style={[
                styles.modeBtnText,
                mode === "select_region" && { color: "#021a0b" },
              ]}
            >
              🗺️ Select India Region
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeBtn, mode === "outline" && styles.modeBtnActive]}
            onPress={() => setMode("outline")}
          >
            <Text
              style={[
                styles.modeBtnText,
                mode === "outline" && { color: "#021a0b" },
              ]}
            >
              ✏️ Outline Field ({polygon.length} pts)
            </Text>
          </TouchableOpacity>
        </View>

        {/* Interactive Leaflet Map of India */}
        <IndiaMapFrame
          mode={mode}
          mapStyle={mapStyle}
          view={view}
          regions={INDIA_FARM_REGIONS}
          polygon={polygon}
          animals={animals}
          onEvent={handleMapEvent}
        />

        {error && <Text style={styles.errorText}>⚠️ {error}</Text>}
        {statusMsg && <Text style={styles.statusText}>{statusMsg}</Text>}

        {/* Outline Controls */}
        <View style={styles.toolbarRow}>
          <TouchableOpacity
            style={styles.toolBtn}
            onPress={handleAutoSampleField}
          >
            <Text style={styles.toolBtnText}>Sample Field</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.toolBtn} onPress={handleUndoVertex}>
            <Text style={styles.toolBtnText}>Undo Point</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.toolBtn} onPress={handleClearOutline}>
            <Text style={styles.toolBtnText}>Clear</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toolBtn, styles.saveToolBtn]}
            onPress={handleSaveToSupabase}
          >
            <Text style={[styles.toolBtnText, { color: "#021a0b" }]}>
              Save DB
            </Text>
          </TouchableOpacity>
        </View>

        {/* Live GeoFence Animal Counters */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>MOVING HERD</Text>
            <Text style={styles.kpiValue}>{animals.length}</Text>
          </View>
          <View style={[styles.kpiCard, styles.kpiInside]}>
            <Text style={styles.kpiLabel}>INSIDE FARM</Text>
            <Text style={[styles.kpiValue, { color: "#4ade80" }]}>
              {insideAnimals.length}
            </Text>
          </View>
          <View style={[styles.kpiCard, styles.kpiOutside]}>
            <Text style={styles.kpiLabel}>OUTSIDE FARM</Text>
            <Text style={[styles.kpiValue, { color: "#ff6b6b" }]}>
              {outsideAnimals.length}
            </Text>
          </View>
        </View>

        {/* Movement Simulation Controls */}
        <View style={styles.simControlsRow}>
          <TouchableOpacity
            style={styles.simControlBtn}
            onPress={() => setIsMoving((m) => !m)}
          >
            <Text style={styles.simControlText}>
              {isMoving ? "⏸ Pause Animal Movement" : "▶ Resume Movement"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.simControlBtn}
            onPress={handleRespawnAnimals}
          >
            <Text style={styles.simControlText}>🔄 Respawn Herd</Text>
          </TouchableOpacity>
        </View>

        {/* Outside Fence Alert Banner */}
        {outsideAnimals.length > 0 && polygon.length >= 3 && (
          <View style={styles.breachCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.breachTitle}>
                🚨 {outsideAnimals.length} Animal(s) Outside Outlined Farm!
              </Text>
              <Text style={styles.breachBody}>
                {outsideAnimals.map((a) => `${a.icon} ${a.name}`).join(" • ")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.breachBtn}
              onPress={handleLogBreachAlert}
            >
              <Text style={styles.breachBtnText}>Log Alert</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Animal Containment Breakdown */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            MOVING ANIMALS STATUS ({animals.length})
          </Text>

          {animals.length === 0 ? (
            <Text style={styles.emptyHint}>
              Select any India region or tap on the map to spawn moving farm animals.
            </Text>
          ) : (
            <>
              <Text style={styles.groupHeading}>
                🟢 Inside Outlined Area ({insideAnimals.length})
              </Text>
              {insideAnimals.length === 0 ? (
                <Text style={styles.emptyHint}>
                  No animals inside outline yet (need at least 3 boundary points).
                </Text>
              ) : (
                insideAnimals.map((a) => (
                  <View key={a.id} style={styles.animalRow}>
                    <Text style={styles.animalName}>
                      {a.icon} {a.name}
                    </Text>
                    <Text style={styles.animalCoords}>
                      {a.latitude.toFixed(5)}°, {a.longitude.toFixed(5)}°
                    </Text>
                  </View>
                ))
              )}

              <Text style={[styles.groupHeading, { marginTop: 12, color: "#ff6b6b" }]}>
                🔴 Outside Outlined Area ({outsideAnimals.length})
              </Text>
              {outsideAnimals.length === 0 ? (
                <Text style={styles.emptyHint}>All animals are safely inside.</Text>
              ) : (
                outsideAnimals.map((a) => (
                  <View key={a.id} style={styles.animalRow}>
                    <Text style={styles.animalName}>
                      {a.icon} {a.name}
                    </Text>
                    <Text style={[styles.animalCoords, { color: "#fca5a5" }]}>
                      {a.latitude.toFixed(5)}°, {a.longitude.toFixed(5)}°
                    </Text>
                  </View>
                ))
              )}
            </>
          )}
        </View>

        {/* Outlined Field Latitude / Longitude Output */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>
              OUTLINED FARM COORDINATES ({polygon.length} VERTICES)
            </Text>
            <TouchableOpacity onPress={() => router.push("/geofence")}>
              <Text style={styles.configLink}>Settings ›</Text>
            </TouchableOpacity>
          </View>

          {centroid ? (
            <View style={styles.centroidBox}>
              <Text style={styles.centroidLabel}>
                CENTER: {centroid.latitude.toFixed(6)}° N,{" "}
                {centroid.longitude.toFixed(6)}° E
              </Text>
              <Text style={styles.areaLabel}>
                ESTIMATED AREA: {areaHectares} hectares
              </Text>
            </View>
          ) : (
            <Text style={styles.emptyHint}>
              No field outlined yet. Tap "Sample Field" or click corners on the map.
            </Text>
          )}

          {polygon.map((pt, idx) => (
            <View key={`${idx}-${pt.latitude}-${pt.longitude}`} style={styles.vertexRow}>
              <Text style={styles.vertexLabel}>Point P{idx + 1}</Text>
              <Text style={styles.vertexCoords}>
                Lat {pt.latitude.toFixed(6)} • Lng {pt.longitude.toFixed(6)}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <BottomNav active="/map" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#040b07" },
  scrollContent: { padding: 16, paddingBottom: 115 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 6,
    marginBottom: 12,
  },
  kicker: {
    color: "#84cc16",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: MONO,
    letterSpacing: 1,
  },
  title: { color: "white", fontSize: 26, fontWeight: "800" },
  layerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#0e1d14",
    borderWidth: 1,
    borderColor: "#244731",
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  layerBtnText: {
    color: "#4ade80",
    fontSize: 11,
    fontWeight: "800",
    fontFamily: MONO,
  },
  regionRow: { gap: 8, marginBottom: 12 },
  regionChip: {
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1f3a28",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  regionChipActive: { backgroundColor: "#4ade80", borderColor: "#4ade80" },
  regionChipText: { color: "white", fontSize: 12, fontWeight: "700" },
  modeRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  modeBtn: {
    flex: 1,
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1f3a28",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  modeBtnActive: { backgroundColor: "#84cc16", borderColor: "#84cc16" },
  modeBtnText: { color: "white", fontSize: 12, fontWeight: "700" },
  errorText: {
    color: "#fca5a5",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 8,
  },
  statusText: {
    color: "#9db39d",
    fontSize: 12,
    marginTop: 8,
    marginBottom: 8,
  },
  toolbarRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
    marginBottom: 12,
  },
  toolBtn: {
    flex: 1,
    backgroundColor: "#112217",
    borderWidth: 1,
    borderColor: "#244731",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  saveToolBtn: { backgroundColor: "#4ade80", borderColor: "#4ade80" },
  toolBtnText: { color: "white", fontSize: 11, fontWeight: "800" },
  kpiRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1f3a28",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  kpiInside: { borderColor: "#166534", backgroundColor: "#0a2113" },
  kpiOutside: { borderColor: "#7f1d1d", backgroundColor: "#240d0d" },
  kpiLabel: {
    color: "#9db39d",
    fontSize: 10,
    fontFamily: MONO,
    fontWeight: "700",
  },
  kpiValue: {
    color: "white",
    fontSize: 22,
    fontWeight: "800",
    fontFamily: MONO,
    marginTop: 2,
  },
  simControlsRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  simControlBtn: {
    flex: 1,
    backgroundColor: "#0e1d14",
    borderWidth: 1,
    borderColor: "#244731",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  simControlText: { color: "#4ade80", fontSize: 12, fontWeight: "700" },
  breachCard: {
    backgroundColor: "#2a0f0f",
    borderWidth: 1,
    borderColor: "#cf4242",
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  breachTitle: { color: "#ff6b6b", fontWeight: "800", fontSize: 13 },
  breachBody: { color: "#fca5a5", fontSize: 12, marginTop: 3 },
  breachBtn: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  breachBtnText: { color: "white", fontWeight: "800", fontSize: 11 },
  card: {
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1a3022",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
  },
  cardHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    color: "#84cc16",
    fontSize: 11,
    fontWeight: "800",
    fontFamily: MONO,
    marginBottom: 10,
  },
  configLink: { color: "#4ade80", fontSize: 12, fontWeight: "700", marginBottom: 10 },
  groupHeading: {
    color: "#4ade80",
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },
  animalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: "#14271b",
  },
  animalName: { color: "white", fontSize: 14, fontWeight: "600" },
  animalCoords: { color: "#4ade80", fontSize: 11, fontFamily: MONO },
  centroidBox: {
    backgroundColor: "#112418",
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  centroidLabel: {
    color: "#4ade80",
    fontSize: 11,
    fontFamily: MONO,
    fontWeight: "700",
  },
  areaLabel: {
    color: "#e5e7eb",
    fontSize: 11,
    fontFamily: MONO,
    marginTop: 4,
  },
  vertexRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: "#14271b",
  },
  vertexLabel: { color: "#9db39d", fontSize: 12, fontWeight: "700", fontFamily: MONO },
  vertexCoords: { color: "white", fontSize: 11, fontFamily: MONO },
  emptyHint: { color: "#6b7280", fontSize: 12 },
});
