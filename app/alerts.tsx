import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import { alertsService } from "@/services/api";
import { formatTimeAgo } from "@/services/time";
import type { AlertItem, AlertSeverity, AlertStatus } from "@/services/types";

const MONO = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "monospace",
});

const SEVERITY_FILTERS: ("All" | AlertSeverity)[] = ["All", "Critical", "Warning"];
const STATUS_FILTERS: ("All" | AlertStatus)[] = [
  "All",
  "active",
  "acknowledged",
  "resolved",
];
const ZONE_FILTERS = ["All", "Zone A", "Zone B", "Zone C", "Zone D"];
const ANIMAL_FILTERS = ["All", "Elephant", "Monkey", "Boar", "Dog", "Peacock"];

const SOURCE_LABEL: Record<AlertItem["source"], string> = {
  camera_ai: "AI_CAM",
  geofence: "GEO_GPS",
  manual: "MANUAL",
};

export default function Alerts() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [severityFilter, setSeverityFilter] = useState<"All" | AlertSeverity>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | AlertStatus>("All");
  const [zoneFilter, setZoneFilter] = useState("All");
  const [animalFilter, setAnimalFilter] = useState("All");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    try {
      setError(null);
      const data = await alertsService.list();
      setAlerts(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load alerts";
      setError(`${msg} (Showing preview telemetry)`);
      setAlerts(alertsService.getDemoList());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
    const unsubscribe = alertsService.subscribe(loadAlerts);
    return unsubscribe;
  }, [loadAlerts]);

  const metrics = useMemo(
    () => ({
      total: alerts.length,
      active: alerts.filter((a) => a.status === "active").length,
      critical: alerts.filter((a) => a.severity === "Critical").length,
      resolved: alerts.filter((a) => a.status === "resolved").length,
    }),
    [alerts],
  );

  const filteredData = useMemo(
    () =>
      alerts.filter((item) => {
        if (severityFilter !== "All" && item.severity !== severityFilter) return false;
        if (statusFilter !== "All" && item.status !== statusFilter) return false;
        if (zoneFilter !== "All" && item.zone_name !== zoneFilter) return false;
        if (animalFilter !== "All" && item.animal !== animalFilter) return false;
        return true;
      }),
    [alerts, animalFilter, severityFilter, statusFilter, zoneFilter],
  );

  const setAlertStatus = async (item: AlertItem, nextStatus: AlertStatus) => {
    setError(null);
    try {
      const updated = await alertsService.updateStatus(item.id, nextStatus);
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update alert status",
      );
    }
  };

  const handleSimulateAlert = async () => {
    setError(null);
    try {
      const samples = [
        { animal: "Elephant", icon: "🐘", count: 2, severity: "Critical" as const, zone_name: "Zone A", location: "East Fence" },
        { animal: "Boar", icon: "🐗", count: 4, severity: "Critical" as const, zone_name: "Zone B", location: "Crop Area" },
        { animal: "Monkey", icon: "🐒", count: 6, severity: "Warning" as const, zone_name: "Zone D", location: "North Perimeter" },
      ];
      const pick = samples[alerts.length % samples.length];
      const created = await alertsService.createTestAlert(pick);
      setAlerts((prev) => [created, ...prev]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create test alert",
      );
    }
  };

  const resetFilters = () => {
    setSeverityFilter("All");
    setStatusFilter("All");
    setZoneFilter("All");
    setAnimalFilter("All");
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Tactical Header */}
      <View style={styles.header}>
        <View>
          <View style={styles.kickerRow}>
            <View style={styles.liveDot} />
            <Text style={styles.kicker}>VAN MITRA // THREAT TELEMETRY</Text>
          </View>
          <Text style={styles.title}>Intrusion Console</Text>
        </View>

        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.simBtn}
            onPress={handleSimulateAlert}
          >
            <Ionicons name="pulse" size={14} color="#021a0b" />
            <Text style={styles.simBtnText}>SIMULATE</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterToggleBtn, showAdvanced && styles.filterToggleActive]}
            onPress={() => setShowAdvanced(!showAdvanced)}
          >
            <Ionicons
              name="options-outline"
              size={15}
              color={showAdvanced ? "#021a0b" : "#84cc16"}
            />
            <Text
              style={[
                styles.filterToggleText,
                showAdvanced && { color: "#021a0b" },
              ]}
            >
              FILTERS
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>⚠️ {error}</Text>
        </View>
      )}

      {/* KPI Telemetry Strip */}
      <View style={styles.kpiRow}>
        <KpiTile
          label="TOTAL"
          value={metrics.total}
          color="#e5e7eb"
          active={
            severityFilter === "All" &&
            statusFilter === "All" &&
            zoneFilter === "All" &&
            animalFilter === "All"
          }
          onPress={resetFilters}
        />
        <KpiTile
          label="ACTIVE"
          value={metrics.active}
          color="#ff6b6b"
          active={statusFilter === "active"}
          onPress={() =>
            setStatusFilter((prev) => (prev === "active" ? "All" : "active"))
          }
        />
        <KpiTile
          label="CRITICAL"
          value={metrics.critical}
          color="#facc15"
          active={severityFilter === "Critical"}
          onPress={() =>
            setSeverityFilter((prev) => (prev === "Critical" ? "All" : "Critical"))
          }
        />
        <KpiTile
          label="RESOLVED"
          value={metrics.resolved}
          color="#4ade80"
          active={statusFilter === "resolved"}
          onPress={() =>
            setStatusFilter((prev) => (prev === "resolved" ? "All" : "resolved"))
          }
        />
      </View>

      {/* Quick Filter Matrix */}
      <View style={styles.quickFilterWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {SEVERITY_FILTERS.map((sev) => {
            const active = severityFilter === sev;
            return (
              <TouchableOpacity
                key={`sev-${sev}`}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSeverityFilter(sev)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  SEV: {sev.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
          {STATUS_FILTERS.filter((s) => s !== "All").map((st) => {
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={`st-${st}`}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setStatusFilter(active ? "All" : st)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {st.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Advanced Zone & Species Matrix */}
      {showAdvanced && (
        <View style={styles.advancedBox}>
          <Text style={styles.advLabel}>SECTOR / ZONE</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {ZONE_FILTERS.map((z) => {
              const active = zoneFilter === z;
              return (
                <TouchableOpacity
                  key={z}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setZoneFilter(z)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {z}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={[styles.advLabel, { marginTop: 10 }]}>SPECIES CLASS</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {ANIMAL_FILTERS.map((an) => {
              const active = animalFilter === an;
              return (
                <TouchableOpacity
                  key={an}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setAnimalFilter(an)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {an}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <TouchableOpacity style={styles.resetBtn} onPress={resetFilters}>
            <Text style={styles.resetBtnText}>RESET ALL FILTERS</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Telemetry Event Feed */}
      <FlatList
        data={filteredData}
        keyExtractor={(item) => item.id}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          loadAlerts();
        }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: 120,
        }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Ionicons name="shield-checkmark-outline" size={32} color="#4ade80" />
            <Text style={styles.emptyTitle}>No matching threat events</Text>
            <Text style={styles.emptyText}>
              Adjust active filters or tap SIMULATE to dispatch a test event.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isResolved = item.status === "resolved";
          const railColor = isResolved
            ? "#4ade80"
            : item.severity === "Critical"
              ? "#ef4444"
              : "#facc15";
          const shortId = item.id.slice(0, 6).toUpperCase();

          return (
            <View style={styles.alertCard}>
              <View style={[styles.severityRail, { backgroundColor: railColor }]} />

              <View style={styles.cardBody}>
                {/* Meta Bar */}
                <View style={styles.metaBar}>
                  <Text style={styles.eventCode}>
                    EVT-{shortId} • {SOURCE_LABEL[item.source]}
                  </Text>
                  <Text style={styles.timestamp}>
                    {formatTimeAgo(item.detected_at)}
                  </Text>
                </View>

                {/* Main Row */}
                <View style={styles.mainRow}>
                  <View style={styles.iconBox}>
                    <Text style={styles.icon}>{item.icon}</Text>
                  </View>

                  <View style={{ flex: 1 }}>
                    <View style={styles.titleRow}>
                      <Text style={styles.animal}>
                        {item.animal} ×{item.count}
                      </Text>
                      <View
                        style={[
                          styles.badge,
                          item.severity === "Critical"
                            ? styles.criticalBadge
                            : styles.warningBadge,
                        ]}
                      >
                        <Text style={styles.badgeText}>
                          {item.severity.toUpperCase()}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusTag,
                          isResolved && styles.statusTagResolved,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusTagText,
                            isResolved && { color: "#4ade80" },
                          ]}
                        >
                          {item.status.toUpperCase()}
                        </Text>
                      </View>
                    </View>

                    <Text style={styles.location}>
                      📍 {item.zone_name} // {item.location}
                    </Text>
                  </View>
                </View>

                {/* Action Control Bar */}
                <View style={styles.actionBar}>
                  {item.status === "active" && (
                    <TouchableOpacity
                      style={styles.ackBtn}
                      onPress={() => setAlertStatus(item, "acknowledged")}
                    >
                      <Text style={styles.ackBtnText}>ACKNOWLEDGE</Text>
                    </TouchableOpacity>
                  )}

                  {item.status !== "resolved" ? (
                    <TouchableOpacity
                      style={styles.resolveBtn}
                      onPress={() => setAlertStatus(item, "resolved")}
                    >
                      <Text style={styles.resolveBtnText}>RESOLVE</Text>
                    </TouchableOpacity>
                  ) : (
                    <TouchableOpacity
                      style={styles.reopenBtn}
                      onPress={() => setAlertStatus(item, "active")}
                    >
                      <Text style={styles.reopenBtnText}>REOPEN</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={styles.camLinkBtn}
                    onPress={() => router.push("/cameras")}
                  >
                    <Ionicons name="videocam-outline" size={14} color="#84cc16" />
                    <Text style={styles.camLinkText}>CAM FEED ›</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        }}
      />

      <BottomNav active="/alerts" />
    </SafeAreaView>
  );
}

function KpiTile({
  label,
  value,
  color,
  active,
  onPress,
}: {
  label: string;
  value: number;
  color: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity
      style={[styles.kpiTile, active && styles.kpiTileActive]}
      onPress={onPress}
    >
      <Text style={styles.kpiLabel}>{label}</Text>
      <Text style={[styles.kpiValue, { color }]}>{value}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#040b07" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 18,
    marginBottom: 12,
  },
  kickerRow: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 2 },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#4ade80",
  },
  kicker: {
    color: "#84cc16",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: MONO,
    letterSpacing: 1,
  },
  title: { color: "white", fontSize: 26, fontWeight: "800" },
  headerActions: { flexDirection: "row", gap: 8 },
  simBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#4ade80",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  simBtnText: {
    color: "#021a0b",
    fontWeight: "800",
    fontSize: 11,
    fontFamily: MONO,
  },
  filterToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#0e1d14",
    borderWidth: 1,
    borderColor: "#1f3a28",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  filterToggleActive: { backgroundColor: "#84cc16", borderColor: "#84cc16" },
  filterToggleText: {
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
  kpiRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 12,
  },
  kpiTile: {
    flex: 1,
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#182e20",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  kpiTileActive: {
    borderColor: "#4ade80",
    backgroundColor: "#112418",
  },
  kpiLabel: {
    color: "#8fb08f",
    fontSize: 10,
    fontFamily: MONO,
    fontWeight: "700",
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: "800",
    fontFamily: MONO,
    marginTop: 2,
  },
  quickFilterWrap: { marginBottom: 10 },
  chipRow: { paddingHorizontal: 16, gap: 8 },
  chip: {
    backgroundColor: "#0c1811",
    borderWidth: 1,
    borderColor: "#1b3324",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  chipActive: { backgroundColor: "#4ade80", borderColor: "#4ade80" },
  chipText: {
    color: "#9db39d",
    fontSize: 11,
    fontWeight: "700",
    fontFamily: MONO,
  },
  chipTextActive: { color: "#021a0b" },
  advancedBox: {
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1b3324",
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: 14,
    paddingVertical: 12,
  },
  advLabel: {
    color: "#84cc16",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: MONO,
    paddingHorizontal: 16,
    marginBottom: 6,
  },
  resetBtn: {
    marginTop: 12,
    marginHorizontal: 16,
    backgroundColor: "#162b1e",
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },
  resetBtnText: {
    color: "#4ade80",
    fontSize: 11,
    fontWeight: "700",
    fontFamily: MONO,
  },
  emptyCard: {
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1b3324",
    borderRadius: 16,
    padding: 26,
    alignItems: "center",
    marginTop: 12,
  },
  emptyTitle: { color: "white", fontSize: 16, fontWeight: "700", marginTop: 10 },
  emptyText: { color: "#9ca3af", textAlign: "center", marginTop: 4, fontSize: 13 },
  alertCard: {
    backgroundColor: "#0b1710",
    borderWidth: 1,
    borderColor: "#1a3022",
    borderRadius: 16,
    marginBottom: 12,
    flexDirection: "row",
    overflow: "hidden",
  },
  severityRail: { width: 5 },
  cardBody: { flex: 1, padding: 14 },
  metaBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  eventCode: {
    color: "#7ca17c",
    fontSize: 11,
    fontFamily: MONO,
    fontWeight: "700",
  },
  timestamp: { color: "#9ca3af", fontSize: 11, fontFamily: MONO },
  mainRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#132419",
    borderWidth: 1,
    borderColor: "#1f3a28",
    justifyContent: "center",
    alignItems: "center",
  },
  icon: { fontSize: 24 },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
  },
  animal: { color: "white", fontSize: 17, fontWeight: "800" },
  badge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 5 },
  criticalBadge: { backgroundColor: "#b91c1c" },
  warningBadge: { backgroundColor: "#a16207" },
  badgeText: { color: "white", fontSize: 10, fontWeight: "800", fontFamily: MONO },
  statusTag: {
    backgroundColor: "#1f2937",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 5,
  },
  statusTagResolved: { backgroundColor: "#112b1b" },
  statusTagText: {
    color: "#e5e7eb",
    fontSize: 10,
    fontWeight: "700",
    fontFamily: MONO,
  },
  location: { color: "#9db39d", fontSize: 13, marginTop: 4 },
  actionBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#14271b",
  },
  ackBtn: {
    backgroundColor: "#422006",
    borderWidth: 1,
    borderColor: "#ca8a04",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  ackBtnText: { color: "#facc15", fontSize: 10, fontWeight: "800", fontFamily: MONO },
  resolveBtn: {
    backgroundColor: "#0f291a",
    borderWidth: 1,
    borderColor: "#22c55e",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  resolveBtnText: {
    color: "#4ade80",
    fontSize: 10,
    fontWeight: "800",
    fontFamily: MONO,
  },
  reopenBtn: {
    backgroundColor: "#1f2937",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
  },
  reopenBtnText: {
    color: "#d1d5db",
    fontSize: 10,
    fontWeight: "800",
    fontFamily: MONO,
  },
  camLinkBtn: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  camLinkText: { color: "#84cc16", fontSize: 11, fontWeight: "800", fontFamily: MONO },
});
