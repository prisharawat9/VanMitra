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
import { camerasService } from "@/services/api";
import { formatTimeAgo } from "@/services/time";
import type { Camera } from "@/services/types";

export default function Cameras() {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadCameras = useCallback(async () => {
    try {
      setError(null);
      const list = await camerasService.list();
      setCameras(list);
      setSelectedId((prev) => prev ?? list[0]?.id ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load cameras");
    }
  }, []);

  useEffect(() => {
    loadCameras();
  }, [loadCameras]);

  const activeCamera =
    cameras.find((c) => c.id === selectedId) ?? cameras[0] ?? null;

  const sendControl = async (payload: {
    is_streaming?: boolean;
    angle?: number;
    tilt?: number;
    zoom?: number;
    mode?: string;
    preset_zone?: string;
  }) => {
    if (!activeCamera) {
      setError("No camera available to control.");
      return;
    }
    setError(null);
    try {
      const updated = await camerasService.control(activeCamera.id, payload);
      setCameras((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Camera command failed",
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <Text style={styles.title}>Camera Control</Text>
          {activeCamera && (
            <TouchableOpacity
              style={styles.detailsBtn}
              onPress={() =>
                router.push({
                  pathname: "/camera-details",
                  params: {
                    name: activeCamera.name,
                    zone: activeCamera.zone_name,
                    location: activeCamera.location,
                    animal: activeCamera.last_animal,
                    status: activeCamera.status,
                    lastDetection: formatTimeAgo(activeCamera.last_detection_at),
                  },
                })
              }
            >
              <Text style={styles.detailsBtnText}>Details ›</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Camera Selector */}
        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠️ {error}</Text>
          </View>
        )}

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cameraSelectorRow}
        >
          {cameras.map((cam) => {
            const isSelected = cam.id === activeCamera?.id;
            return (
              <TouchableOpacity
                key={cam.id}
                style={[styles.camChip, isSelected && styles.camChipActive]}
                onPress={() => setSelectedId(cam.id)}
              >
                <Text
                  style={[
                    styles.camChipText,
                    isSelected && { color: "#050c08" },
                  ]}
                >
                  {cam.name} ({cam.status})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Live Feed */}
        <View style={styles.feedContainer}>
          <Text style={styles.feedTitle}>
            LIVE FEED • {activeCamera?.zone_name ?? "Zone A"}
          </Text>

          <View style={styles.feedBox}>
            {activeCamera?.is_streaming ? (
              <>
                <Text style={styles.feedEmoji}>📷</Text>
                <Text style={styles.feedText}>
                  {activeCamera.name} Active
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.feedEmoji}>🚫</Text>
                <Text style={styles.feedText}>Camera Offline</Text>
              </>
            )}
          </View>
        </View>

        {/* Camera Status */}
        <View style={styles.statusCard}>
          <Text style={styles.statusText}>
            Angle: {activeCamera?.angle ?? 90}°
          </Text>
          <Text style={styles.statusText}>
            Tilt: {activeCamera?.tilt ?? 0}°
          </Text>
          <Text style={styles.statusText}>
            Zoom: {activeCamera?.zoom ?? 1}x
          </Text>
          <Text style={styles.statusText}>
            Mode: {activeCamera?.mode ?? "Manual"}
          </Text>
        </View>

        {/* Power Control */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Power Control</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={styles.greenButton}
              onPress={() => sendControl({ is_streaming: true })}
            >
              <Text style={styles.buttonText}>Start Camera</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.redButton}
              onPress={() => sendControl({ is_streaming: false })}
            >
              <Text style={styles.buttonText}>Stop Camera</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Pan Control */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Pan Control</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() =>
                sendControl({
                  angle: Math.max(0, (activeCamera?.angle ?? 90) - 15),
                  mode: "Manual",
                })
              }
            >
              <Text style={styles.buttonText}>⬅ Left</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() =>
                sendControl({
                  angle: Math.min(360, (activeCamera?.angle ?? 90) + 15),
                  mode: "Manual",
                })
              }
            >
              <Text style={styles.buttonText}>Right ➡</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Tilt Control */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tilt Control</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() =>
                sendControl({
                  tilt: (activeCamera?.tilt ?? 0) + 5,
                  mode: "Manual",
                })
              }
            >
              <Text style={styles.buttonText}>⬆ Up</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() =>
                sendControl({
                  tilt: (activeCamera?.tilt ?? 0) - 5,
                  mode: "Manual",
                })
              }
            >
              <Text style={styles.buttonText}>⬇ Down</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Zoom Control */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Zoom Control</Text>
          <View style={styles.row}>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() =>
                sendControl({
                  zoom: Math.max(1, (activeCamera?.zoom ?? 1) - 1),
                  mode: "Manual",
                })
              }
            >
              <Text style={styles.buttonText}>➖ Zoom</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.controlButton}
              onPress={() =>
                sendControl({
                  zoom: (activeCamera?.zoom ?? 1) + 1,
                  mode: "Manual",
                })
              }
            >
              <Text style={styles.buttonText}>➕ Zoom</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Auto Patrol */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Auto Patrol</Text>
          <TouchableOpacity
            style={styles.autoButton}
            onPress={() =>
              sendControl({ mode: "Auto Scan", angle: 180, tilt: 0 })
            }
          >
            <Text style={[styles.buttonText, { color: "#050c08" }]}>
              Start Auto Scan
            </Text>
          </TouchableOpacity>
        </View>

        {/* Quick Zones */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Zones</Text>
          <View style={styles.zoneGrid}>
            {["Zone A", "Zone B", "Zone C", "Zone D"].map((zone) => (
              <TouchableOpacity
                key={zone}
                style={styles.zoneButton}
                onPress={() => sendControl({ preset_zone: zone })}
              >
                <Text style={styles.buttonText}>{zone}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={{ height: 120 }} />
      </ScrollView>

      <BottomNav active="/cameras" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08" },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    marginBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  title: { color: "white", fontSize: 32, fontWeight: "800" },
  detailsBtn: {
    backgroundColor: "#111f16",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
  },
  detailsBtnText: { color: "#84cc16", fontWeight: "700" },
  errorBanner: {
    backgroundColor: "#3a1414",
    borderWidth: 1,
    borderColor: "#cf4242",
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 12,
    padding: 12,
  },
  errorBannerText: { color: "#fca5a5", fontSize: 13, fontWeight: "600" },
  cameraSelectorRow: {
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 16,
  },
  camChip: {
    backgroundColor: "#111f16",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
  },
  camChipActive: { backgroundColor: "#84cc16" },
  camChipText: { color: "white", fontWeight: "700", fontSize: 13 },
  feedContainer: { paddingHorizontal: 20 },
  feedTitle: { color: "#84cc16", fontWeight: "700", marginBottom: 10 },
  feedBox: {
    height: 210,
    backgroundColor: "#111f16",
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  feedEmoji: { fontSize: 60 },
  feedText: { color: "white", fontSize: 18, marginTop: 10 },
  statusCard: {
    backgroundColor: "#111f16",
    margin: 20,
    padding: 18,
    borderRadius: 18,
  },
  statusText: { color: "white", marginBottom: 6, fontSize: 15 },
  section: { paddingHorizontal: 20, marginBottom: 22 },
  sectionTitle: {
    color: "#84cc16",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  row: { flexDirection: "row", justifyContent: "space-between" },
  greenButton: {
    backgroundColor: "#16a34a",
    flex: 1,
    marginRight: 8,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  redButton: {
    backgroundColor: "#dc2626",
    flex: 1,
    marginLeft: 8,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  controlButton: {
    backgroundColor: "#1b3324",
    flex: 1,
    marginHorizontal: 5,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  autoButton: {
    backgroundColor: "#84cc16",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  zoneGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  zoneButton: {
    width: "48%",
    backgroundColor: "#1b3324",
    padding: 16,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 10,
  },
  buttonText: { color: "white", fontWeight: "700" },
});
