import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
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
import { alertsService, camerasService } from "@/services/api";
import { formatTimeAgo } from "@/services/time";
import type { Camera } from "@/services/types";

const MONO = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});

const ZONE_PRESETS = [
  { code: "Zone A", sector: "East Fence", angle: 45, tilt: 10 },
  { code: "Zone B", sector: "Crop Area", angle: 120, tilt: 20 },
  { code: "Zone C", sector: "West Fence", angle: 220, tilt: 15 },
  { code: "Zone D", sector: "North Road", angle: 300, tilt: 5 },
];

const ZOOM_PRESETS = [1, 2, 4, 8];
const MODES = ["Manual", "Auto Scan", "Night IR"];

export default function Cameras() {
  const [cameras, setCameras] = useState<Camera[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCameras = useCallback(async () => {
    try {
      setError(null);
      const list = await camerasService.list();
      setCameras(list);
      setSelectedId((prev) => prev ?? list[0]?.id ?? null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load cameras";
      setError(`${msg} (Showing preview nodes)`);
      const demo = camerasService.getDemoList();
      setCameras(demo);
      setSelectedId((prev) => prev ?? demo[0]?.id ?? null);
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
      setError("No camera node selected.");
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const updated = await camerasService.control(activeCamera.id, payload);
      setCameras((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "PTZ command failed");
    }
  };

  const handleCaptureSighting = async () => {
    if (!activeCamera) return;
    setError(null);
    setNotice(null);
    try {
      const animal =
        activeCamera.last_animal && activeCamera.last_animal !== "None"
          ? activeCamera.last_animal
          : "Boar";
      await alertsService.createTestAlert({
        animal,
        icon: animal === "Elephant" ? "🐘" : animal === "Monkey" ? "🐒" : "🐗",
        count: 1,
        severity: "Critical",
        zone_name: activeCamera.zone_name,
        location: activeCamera.location,
        source: "camera_ai",
      });
      setNotice(
        `Snapshot sighting logged (${animal} @ ${activeCamera.zone_name}).`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to log camera sighting",
      );
    }
  };

  const zoomPercent = Math.min(100, Math.round(((activeCamera?.zoom ?? 1) / 10) * 100));

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Tactical Header */}
        <View style={styles.header}>
          <View>
            <View style={styles.kickerRow}>
              <View
                style={[
                  styles.statusLed,
                  activeCamera?.is_streaming
                    ? styles.ledGreen
                    : styles.ledRed,
                ]}
              />
              <Text style={styles.kicker}>VAN MITRA // OPTICS & PTZ</Text>
            </View>
            <Text style={styles.title}>Camera Operations</Text>
          </View>

          {activeCamera && (
            <TouchableOpacity
              style={styles.specsBtn}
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
              <Text style={styles.specsBtnText}>SPECS ›</Text>
            </TouchableOpacity>
          )}
        </View>

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠️ {error}</Text>
          </View>
        )}
        {notice && (
          <View style={styles.noticeBanner}>
            <Text style={styles.noticeBannerText}>✓ {notice}</Text>
          </View>
        )}

        {/* Camera Node Switcher */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.nodeRow}
        >
          {cameras.map((cam) => {
            const isSelected = cam.id === activeCamera?.id;
            const online = cam.status === "Online";
            return (
              <TouchableOpacity
                key={cam.id}
                style={[styles.nodeCard, isSelected && styles.nodeCardActive]}
                onPress={() => setSelectedId(cam.id)}
              >
                <View style={styles.nodeTop}>
                  <Text
                    style={[
                      styles.nodeCode,
                      isSelected && { color: "#4ade80" },
                    ]}
                  >
                    {cam.camera_code}
                  </Text>
                  <View
                    style={[
                      styles.nodeDot,
                      { backgroundColor: online ? "#4ade80" : "#ef4444" },
                    ]}
                  />
                </View>
                <Text style={styles.nodeZone}>{cam.zone_name}</Text>
                <Text style={styles.nodeLoc}>{cam.location}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Surveillance HUD Viewport */}
        <View style={styles.hudContainer}>
          <View style={styles.hudScreen}>
            {/* Corner Reticles */}
            <View style={[styles.reticle, styles.reticleTL]} />
            <View style={[styles.reticle, styles.reticleTR]} />
            <View style={[styles.reticle, styles.reticleBL]} />
            <View style={[styles.reticle, styles.reticleBR]} />

            {/* Top Overlay */}
            <View style={styles.hudTopBar}>
              <View style={styles.recBadge}>
                <View
                  style={[
                    styles.recDot,
                    !activeCamera?.is_streaming && { backgroundColor: "#6b7280" },
                  ]}
                />
                <Text style={styles.recText}>
                  {activeCamera?.is_streaming ? "REC • LIVE" : "STANDBY"}
                </Text>
              </View>
              <Text style={styles.hudCamLabel}>
                {activeCamera?.camera_code ?? "CAM-01"} //{" "}
                {activeCamera?.zone_name?.toUpperCase() ?? "ZONE A"}
              </Text>
            </View>

            {/* Center Viewport */}
            <View style={styles.hudCenter}>
              {activeCamera?.is_streaming ? (
                <View style={styles.targetBox}>
                  <Ionicons name="scan-outline" size={44} color="#4ade80" />
                  <Text style={styles.hudActiveTitle}>
                    OPTICAL STREAM ACTIVE
                  </Text>
                  <Text style={styles.hudSubInfo}>
                    LAST TARGET: {activeCamera.last_animal.toUpperCase()}
                  </Text>
                </View>
              ) : (
                <View style={styles.targetBoxOffline}>
                  <Ionicons
                    name="videocam-off-outline"
                    size={42}
                    color="#ef4444"
                  />
                  <Text style={styles.hudOfflineTitle}>FEED SUSPENDED</Text>
                  <Text style={styles.hudSubInfo}>
                    ENGAGE STREAM POWER BELOW
                  </Text>
                </View>
              )}
            </View>

            {/* Bottom Telemetry Bar */}
            <View style={styles.hudBottomBar}>
              <Text style={styles.hudTelemetry}>
                PAN {String(activeCamera?.angle ?? 90).padStart(3, "0")}°
              </Text>
              <Text style={styles.hudTelemetry}>
                TILT {(activeCamera?.tilt ?? 0) >= 0 ? "+" : ""}
                {activeCamera?.tilt ?? 0}°
              </Text>
              <Text style={styles.hudTelemetry}>
                ZOOM {(activeCamera?.zoom ?? 1).toFixed(1)}x
              </Text>
              <Text style={[styles.hudTelemetry, { color: "#4ade80" }]}>
                {(activeCamera?.mode ?? "Manual").toUpperCase()}
              </Text>
            </View>
          </View>

          {/* Power & Capture Bar */}
          <View style={styles.streamActionRow}>
            <TouchableOpacity
              style={[
                styles.powerToggleBtn,
                activeCamera?.is_streaming
                  ? styles.powerStopBtn
                  : styles.powerStartBtn,
              ]}
              onPress={() =>
                sendControl({ is_streaming: !activeCamera?.is_streaming })
              }
            >
              <Ionicons
                name={activeCamera?.is_streaming ? "stop-circle" : "play-circle"}
                size={18}
                color="white"
              />
              <Text style={styles.powerToggleText}>
                {activeCamera?.is_streaming ? "STOP STREAM" : "START STREAM"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.captureBtn}
              onPress={handleCaptureSighting}
            >
              <Ionicons name="camera" size={16} color="#021a0b" />
              <Text style={styles.captureBtnText}>LOG SIGHTING</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Telemetry Readout Strip */}
        <View style={styles.telemetryStrip}>
          <TelemetryMetric
            label="AZIMUTH"
            value={`${activeCamera?.angle ?? 90}°`}
          />
          <TelemetryMetric
            label="ELEVATION"
            value={`${activeCamera?.tilt ?? 0}°`}
          />
          <TelemetryMetric
            label="OPTICAL"
            value={`${activeCamera?.zoom ?? 1}x`}
          />
          <TelemetryMetric
            label="MODE"
            value={(activeCamera?.mode ?? "Manual").toUpperCase()}
          />
        </View>

        {/* Precision PTZ Gimbal D-Pad */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>GIMBAL PTZ CONTROL</Text>

          <View style={styles.dpadGrid}>
            <View style={styles.dpadRow}>
              <TouchableOpacity
                style={styles.dpadBtn}
                onPress={() =>
                  sendControl({
                    tilt: Math.min(90, (activeCamera?.tilt ?? 0) + 5),
                    mode: "Manual",
                  })
                }
              >
                <Ionicons name="chevron-up" size={20} color="#4ade80" />
                <Text style={styles.dpadText}>TILT +5°</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.dpadMiddleRow}>
              <TouchableOpacity
                style={styles.dpadBtn}
                onPress={() =>
                  sendControl({
                    angle: Math.max(0, (activeCamera?.angle ?? 90) - 15),
                    mode: "Manual",
                  })
                }
              >
                <Ionicons name="chevron-back" size={20} color="#4ade80" />
                <Text style={styles.dpadText}>PAN -15°</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.dpadCenterBtn}
                onPress={() =>
                  sendControl({ angle: 180, tilt: 0, mode: "Manual" })
                }
              >
                <Ionicons name="locate" size={20} color="#021a0b" />
                <Text style={styles.dpadCenterText}>CENTER</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.dpadBtn}
                onPress={() =>
                  sendControl({
                    angle: Math.min(360, (activeCamera?.angle ?? 90) + 15),
                    mode: "Manual",
                  })
                }
              >
                <Ionicons name="chevron-forward" size={20} color="#4ade80" />
                <Text style={styles.dpadText}>PAN +15°</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.dpadRow}>
              <TouchableOpacity
                style={styles.dpadBtn}
                onPress={() =>
                  sendControl({
                    tilt: Math.max(-90, (activeCamera?.tilt ?? 0) - 5),
                    mode: "Manual",
                  })
                }
              >
                <Ionicons name="chevron-down" size={20} color="#4ade80" />
                <Text style={styles.dpadText}>TILT -5°</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Optical Zoom Control */}
        <View style={styles.panel}>
          <View style={styles.zoomHeader}>
            <Text style={styles.panelTitle}>OPTICAL ZOOM</Text>
            <Text style={styles.zoomReadout}>{activeCamera?.zoom ?? 1}x / 10x</Text>
          </View>

          <View style={styles.zoomTrack}>
            <View style={[styles.zoomFill, { width: `${zoomPercent}%` }]} />
          </View>

          <View style={styles.zoomActions}>
            <TouchableOpacity
              style={styles.zoomStepBtn}
              onPress={() =>
                sendControl({
                  zoom: Math.max(1, (activeCamera?.zoom ?? 1) - 1),
                  mode: "Manual",
                })
              }
            >
              <Text style={styles.zoomStepText}>− 1x</Text>
            </TouchableOpacity>

            {ZOOM_PRESETS.map((z) => {
              const active = activeCamera?.zoom === z;
              return (
                <TouchableOpacity
                  key={z}
                  style={[styles.zoomPresetBtn, active && styles.zoomPresetActive]}
                  onPress={() => sendControl({ zoom: z, mode: "Manual" })}
                >
                  <Text
                    style={[
                      styles.zoomPresetText,
                      active && { color: "#021a0b" },
                    ]}
                  >
                    {z}x
                  </Text>
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={styles.zoomStepBtn}
              onPress={() =>
                sendControl({
                  zoom: Math.min(10, (activeCamera?.zoom ?? 1) + 1),
                  mode: "Manual",
                })
              }
            >
              <Text style={styles.zoomStepText}>+ 1x</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Patrol Modes */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>PATROL & OPTICS MODE</Text>
          <View style={styles.modeRow}>
            {MODES.map((m) => {
              const active = activeCamera?.mode === m;
              return (
                <TouchableOpacity
                  key={m}
                  style={[styles.modeChip, active && styles.modeChipActive]}
                  onPress={() =>
                    sendControl(
                      m === "Auto Scan"
                        ? { mode: m, angle: 180, tilt: 0 }
                        : { mode: m },
                    )
                  }
                >
                  <Text
                    style={[
                      styles.modeChipText,
                      active && { color: "#021a0b" },
                    ]}
                  >
                    {m.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Sector Lock Presets */}
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>SECTOR LOCK PRESETS</Text>
          <View style={styles.zoneGrid}>
            {ZONE_PRESETS.map((z) => {
              const active = activeCamera?.mode === z.code;
              return (
                <TouchableOpacity
                  key={z.code}
                  style={[styles.zoneCard, active && styles.zoneCardActive]}
                  onPress={() => sendControl({ preset_zone: z.code })}
                >
                  <Text
                    style={[
                      styles.zoneTitle,
                      active && { color: "#4ade80" },
                    ]}
                  >
                    {z.code}
                  </Text>
                  <Text style={styles.zoneSector}>{z.sector}</Text>
                  <Text style={styles.zoneCoords}>
                    PAN {z.angle}° • TILT {z.tilt}°
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={{ height: 110 }} />
      </ScrollView>

      <BottomNav active="/cameras" />
    </SafeAreaView>
  );
}

function TelemetryMetric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metricTile}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={styles.metricValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#040b07" },
  header: {
    paddingHorizontal: 16,
    paddingTop: 18,
    marginBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  statusLed: { width: 8, height: 8, borderRadius: 4 },
  ledGreen: { backgroundColor: "#4ade80" },
  ledRed: { backgroundColor: "#ef4444" },
  kicker: {
    color: "#84cc16",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: MONO,
    letterSpacing: 1,
  },
  title: { color: "white", fontSize: 26, fontWeight: "800" },
  specsBtn: {
    backgroundColor: "#0e1d14",
    borderWidth: 1,
    borderColor: "#1f3a28",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  specsBtnText: {
    color: "#84cc16",
    fontWeight: "800",
    fontSize: 11,
    fontFamily: MONO,
  },
  errorBanner: {
    backgroundColor: "#3a1414",
    borderWidth: 1,
    borderColor: "#cf4242",
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 10,
    padding: 10,
  },
  errorBannerText: { color: "#fca5a5", fontSize: 12, fontWeight: "600" },
  noticeBanner: {
    backgroundColor: "#0f291a",
    borderWidth: 1,
    borderColor: "#22c55e",
    marginHorizontal: 16,
    marginBottom: 10,
    borderRadius: 10,
    padding: 10,
  },
  noticeBannerText: { color: "#4ade80", fontSize: 12, fontWeight: "700" },
  nodeRow: { paddingHorizontal: 16, gap: 10, marginBottom: 14 },
  nodeCard: {
    width: 128,
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1a3022",
    borderRadius: 14,
    padding: 12,
  },
  nodeCardActive: {
    borderColor: "#4ade80",
    backgroundColor: "#102418",
  },
  nodeTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  nodeCode: {
    color: "white",
    fontSize: 12,
    fontWeight: "800",
    fontFamily: MONO,
  },
  nodeDot: { width: 8, height: 8, borderRadius: 4 },
  nodeZone: { color: "#e5e7eb", fontSize: 14, fontWeight: "700" },
  nodeLoc: { color: "#7ca17c", fontSize: 11, marginTop: 2 },
  hudContainer: { paddingHorizontal: 16, marginBottom: 14 },
  hudScreen: {
    height: 220,
    backgroundColor: "#07110b",
    borderWidth: 1,
    borderColor: "#1f3a28",
    borderRadius: 16,
    padding: 14,
    justifyContent: "space-between",
    position: "relative",
    overflow: "hidden",
  },
  reticle: {
    position: "absolute",
    width: 18,
    height: 18,
    borderColor: "#4ade80",
  },
  reticleTL: { top: 8, left: 8, borderTopWidth: 2, borderLeftWidth: 2 },
  reticleTR: { top: 8, right: 8, borderTopWidth: 2, borderRightWidth: 2 },
  reticleBL: { bottom: 8, left: 8, borderBottomWidth: 2, borderLeftWidth: 2 },
  reticleBR: { bottom: 8, right: 8, borderBottomWidth: 2, borderRightWidth: 2 },
  hudTopBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  recBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  recDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#ef4444" },
  recText: {
    color: "white",
    fontSize: 10,
    fontWeight: "800",
    fontFamily: MONO,
  },
  hudCamLabel: {
    color: "#84cc16",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: MONO,
  },
  hudCenter: { alignItems: "center", justifyContent: "center" },
  targetBox: {
    alignItems: "center",
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "rgba(74,222,128,0.45)",
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 14,
  },
  targetBoxOffline: { alignItems: "center", paddingVertical: 14 },
  hudActiveTitle: {
    color: "#4ade80",
    fontSize: 12,
    fontWeight: "800",
    fontFamily: MONO,
    marginTop: 6,
  },
  hudOfflineTitle: {
    color: "#ef4444",
    fontSize: 12,
    fontWeight: "800",
    fontFamily: MONO,
    marginTop: 6,
  },
  hudSubInfo: {
    color: "#9db39d",
    fontSize: 10,
    fontFamily: MONO,
    marginTop: 3,
  },
  hudBottomBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  hudTelemetry: {
    color: "#e5e7eb",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: MONO,
  },
  streamActionRow: { flexDirection: "row", gap: 10, marginTop: 10 },
  powerToggleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
  },
  powerStartBtn: { backgroundColor: "#16a34a" },
  powerStopBtn: { backgroundColor: "#dc2626" },
  powerToggleText: {
    color: "white",
    fontWeight: "800",
    fontSize: 12,
    fontFamily: MONO,
  },
  captureBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#84cc16",
    paddingVertical: 13,
    borderRadius: 12,
  },
  captureBtnText: {
    color: "#021a0b",
    fontWeight: "800",
    fontSize: 12,
    fontFamily: MONO,
  },
  telemetryStrip: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 14,
  },
  metricTile: {
    flex: 1,
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1a3022",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: "center",
  },
  metricLabel: {
    color: "#7ca17c",
    fontSize: 9,
    fontFamily: MONO,
    fontWeight: "700",
  },
  metricValue: {
    color: "white",
    fontSize: 13,
    fontFamily: MONO,
    fontWeight: "800",
    marginTop: 3,
  },
  panel: {
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1a3022",
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  panelTitle: {
    color: "#84cc16",
    fontSize: 11,
    fontWeight: "800",
    fontFamily: MONO,
    letterSpacing: 1,
    marginBottom: 12,
  },
  dpadGrid: { alignItems: "center", gap: 10 },
  dpadRow: { alignItems: "center" },
  dpadMiddleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    width: "100%",
    justifyContent: "center",
  },
  dpadBtn: {
    minWidth: 96,
    backgroundColor: "#13261a",
    borderWidth: 1,
    borderColor: "#244731",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: "center",
    gap: 2,
  },
  dpadText: {
    color: "white",
    fontSize: 10,
    fontWeight: "800",
    fontFamily: MONO,
  },
  dpadCenterBtn: {
    width: 88,
    height: 62,
    backgroundColor: "#4ade80",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  dpadCenterText: {
    color: "#021a0b",
    fontSize: 10,
    fontWeight: "800",
    fontFamily: MONO,
  },
  zoomHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  zoomReadout: {
    color: "white",
    fontSize: 12,
    fontWeight: "800",
    fontFamily: MONO,
    marginBottom: 12,
  },
  zoomTrack: {
    height: 8,
    backgroundColor: "#14271b",
    borderRadius: 4,
    overflow: "hidden",
    marginBottom: 12,
  },
  zoomFill: { height: "100%", backgroundColor: "#4ade80", borderRadius: 4 },
  zoomActions: { flexDirection: "row", gap: 6 },
  zoomStepBtn: {
    backgroundColor: "#162b1e",
    borderWidth: 1,
    borderColor: "#244731",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  zoomStepText: {
    color: "#4ade80",
    fontSize: 11,
    fontWeight: "800",
    fontFamily: MONO,
  },
  zoomPresetBtn: {
    flex: 1,
    backgroundColor: "#132419",
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: "center",
  },
  zoomPresetActive: { backgroundColor: "#4ade80" },
  zoomPresetText: {
    color: "white",
    fontSize: 11,
    fontWeight: "800",
    fontFamily: MONO,
  },
  modeRow: { flexDirection: "row", gap: 8 },
  modeChip: {
    flex: 1,
    backgroundColor: "#132419",
    borderWidth: 1,
    borderColor: "#244731",
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
  },
  modeChipActive: { backgroundColor: "#84cc16", borderColor: "#84cc16" },
  modeChipText: {
    color: "white",
    fontSize: 10,
    fontWeight: "800",
    fontFamily: MONO,
  },
  zoneGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
  },
  zoneCard: {
    width: "48%",
    backgroundColor: "#132419",
    borderWidth: 1,
    borderColor: "#244731",
    borderRadius: 12,
    padding: 12,
  },
  zoneCardActive: {
    borderColor: "#4ade80",
    backgroundColor: "#142e1e",
  },
  zoneTitle: { color: "white", fontSize: 15, fontWeight: "800" },
  zoneSector: { color: "#9db39d", fontSize: 12, marginTop: 2 },
  zoneCoords: {
    color: "#84cc16",
    fontSize: 10,
    fontFamily: MONO,
    marginTop: 6,
  },
});
