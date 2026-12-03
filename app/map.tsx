import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import { alertsService, geofenceService, settingsService } from "@/services/api";
import { formatTimeAgo } from "@/services/time";
import type { AlertItem, Animal, AnimalGeofenceStatus } from "@/services/types";

const STATUS_DOT: Record<AnimalGeofenceStatus, string> = {
  safe: "🟢",
  warning: "🟡",
  outside: "🔴",
};

const STATUS_LABEL: Record<AnimalGeofenceStatus, string> = {
  safe: "Safe",
  warning: "Near Boundary",
  outside: "Outside Fence",
};

function computeMarkerOffset(
  animal: Animal,
  centerLat: number,
  centerLng: number,
  radiusMeters: number,
): { top: number; left: number } {
  // Approximate meters per degree at ~23 deg latitude
  const dyMeters = (animal.latitude - centerLat) * 111_000;
  const dxMeters = (animal.longitude - centerLng) * 102_000;
  const maxVisualRadius = 115;
  const scale = maxVisualRadius / Math.max(100, radiusMeters);
  const clampedX = Math.max(-165, Math.min(165, dxMeters * scale));
  const clampedY = Math.max(-135, Math.min(135, -dyMeters * scale));

  return {
    left: 135 + clampedX,
    top: 135 + clampedY,
  };
}

export default function MapScreen() {
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [latestAlert, setLatestAlert] = useState<AlertItem | null>(null);
  const [centerLat, setCenterLat] = useState(23.412);
  const [centerLng, setCenterLng] = useState(85.44);
  const [radiusMeters, setRadiusMeters] = useState(500);

  const loadData = useCallback(async () => {
    const [animalList, alertList, settings] = await Promise.all([
      geofenceService.listAnimals(),
      alertsService.list(),
      settingsService.get(),
    ]);
    setAnimals(animalList);
    setLatestAlert(alertList[0] ?? null);
    setCenterLat(settings.geofence_center_lat);
    setCenterLng(settings.geofence_center_lng);
    setRadiusMeters(settings.geofence_radius_meters);
  }, []);

  useEffect(() => {
    loadData();
    const unsubAnimals = geofenceService.subscribeAnimals(loadData);
    const unsubAlerts = alertsService.subscribe(loadData);
    return () => {
      unsubAnimals();
      unsubAlerts();
    };
  }, [loadData]);

  const insideCount = animals.filter((a) => a.status === "safe").length;
  const nearCount = animals.filter((a) => a.status === "warning").length;
  const outsideCount = animals.filter((a) => a.status === "outside").length;
  const gpsOnlineCount = animals.filter((a) => a.gps_online).length;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 110 }}
      >
        <View style={styles.headerRow}>
          <Text style={styles.title}>Live GeoFence Map</Text>
          <TouchableOpacity
            style={styles.configBtn}
            onPress={() => router.push("/geofence")}
          >
            <Text style={styles.configBtnText}>Boundary ›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.mapContainer}>
          <View style={styles.fenceCircle}>
            <Text style={styles.centerPoint}>📍</Text>

            {animals.map((animal) => {
              const pos = computeMarkerOffset(
                animal,
                centerLat,
                centerLng,
                radiusMeters,
              );
              return (
                <View
                  key={animal.id}
                  style={[styles.animal, { top: pos.top, left: pos.left }]}
                >
                  <Text style={styles.emoji}>{animal.icon}</Text>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.legendCard}>
          <Text style={styles.legendTitle}>Animal Status</Text>
          {animals.map((animal) => (
            <Text key={animal.id} style={styles.legendText}>
              {STATUS_DOT[animal.status]} {animal.name} -{" "}
              {STATUS_LABEL[animal.status]}
            </Text>
          ))}
        </View>

        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>Live Statistics</Text>
          <Text style={styles.statsText}>Animals Inside: {insideCount}</Text>
          <Text style={styles.statsText}>Near Boundary: {nearCount}</Text>
          <Text style={styles.statsText}>Outside Fence: {outsideCount}</Text>
          <Text style={styles.statsText}>
            GPS Devices Online: {gpsOnlineCount}
          </Text>
        </View>

        {latestAlert && (
          <View style={styles.alertCard}>
            <Text style={styles.alertTitle}>🚨 Latest Alert</Text>
            <Text style={styles.alertText}>
              {latestAlert.animal} ×{latestAlert.count} • {latestAlert.zone_name}{" "}
              ({latestAlert.location})
            </Text>
            <Text style={styles.alertTime}>
              {formatTimeAgo(latestAlert.detected_at)}
            </Text>
          </View>
        )}
      </ScrollView>

      <BottomNav active="/map" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08", paddingTop: 20 },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  title: { color: "white", fontSize: 28, fontWeight: "800" },
  configBtn: {
    backgroundColor: "#111f16",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  configBtnText: { color: "#84cc16", fontWeight: "700" },
  mapContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  fenceCircle: {
    width: 300,
    height: 300,
    borderRadius: 150,
    borderWidth: 4,
    borderColor: "#84cc16",
    backgroundColor: "rgba(132,204,22,0.08)",
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  centerPoint: { fontSize: 28 },
  animal: { position: "absolute" },
  emoji: { fontSize: 28 },
  legendCard: {
    backgroundColor: "#111f16",
    marginHorizontal: 20,
    padding: 15,
    borderRadius: 16,
    marginBottom: 12,
  },
  legendTitle: {
    color: "#84cc16",
    fontWeight: "700",
    marginBottom: 10,
    fontSize: 16,
  },
  legendText: { color: "white", marginBottom: 6 },
  statsCard: {
    backgroundColor: "#111f16",
    marginHorizontal: 20,
    padding: 15,
    borderRadius: 16,
    marginBottom: 12,
  },
  statsTitle: {
    color: "#84cc16",
    fontWeight: "700",
    marginBottom: 10,
    fontSize: 16,
  },
  statsText: { color: "white", marginBottom: 5 },
  alertCard: {
    backgroundColor: "#2a0f0f",
    borderWidth: 1,
    borderColor: "#7f1d1d",
    marginHorizontal: 20,
    padding: 15,
    borderRadius: 16,
  },
  alertTitle: { color: "#ef4444", fontWeight: "700", marginBottom: 8 },
  alertText: { color: "white" },
  alertTime: { color: "#9ca3af", marginTop: 5 },
});
