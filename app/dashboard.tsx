import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import { alertsService, dashboardService } from "@/services/api";
import { formatTimeAgo } from "@/services/time";
import type { DashboardSummary, ZoneStatus } from "@/services/types";

const ZONE_BOX_STYLES: Record<ZoneStatus, { box: object; text: object }> = {
  RED: { box: { backgroundColor: "#551313" }, text: { color: "#ff6b6b" } },
  CLEAR: { box: { backgroundColor: "#1a3324" }, text: { color: "#4ade80" } },
  WARNING: { box: { backgroundColor: "#4d3705" }, text: { color: "#facc15" } },
};

export default function Dashboard() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      setError(null);
      const data = await dashboardService.getSummary();
      setSummary(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to connect to database";
      setError(`${msg} (Showing preview data — run migration + seed SQL in Supabase)`);
      setSummary(dashboardService.getDemoSummary());
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
    const unsubscribe = alertsService.subscribe(loadDashboard);
    return unsubscribe;
  }, [loadDashboard]);

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 120 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor="#4ade80"
            onRefresh={() => {
              setRefreshing(true);
              loadDashboard();
            }}
          />
        }
      >
        <Text style={styles.greeting}>Good Morning,</Text>
        <Text style={styles.name}>{summary?.farmerName ?? "Rajan Farmer"} 👨‍🌾</Text>

        <View style={styles.systemRow}>
          <View
            style={[
              styles.greenDot,
              summary?.systemOnline === false && { backgroundColor: "#ef4444" },
            ]}
          />
          <Text
            style={[
              styles.systemText,
              summary?.systemOnline === false && { color: "#ef4444" },
            ]}
          >
            System Status: {summary?.systemOnline === false ? "OFFLINE" : "ONLINE"}
          </Text>
        </View>

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>⚠️ {error}</Text>
          </View>
        )}

        {/* Stats */}
        <View style={styles.statsRow}>
          <TouchableOpacity
            style={[styles.statCard, styles.redCard]}
            onPress={() => router.push("/alerts")}
          >
            <Text style={styles.statIcon}>🚨</Text>
            <Text style={styles.statLabel}>Active</Text>
            <Text style={styles.statNumberRed}>
              {summary?.activeAlertsCount ?? 0}
            </Text>
            <Text style={styles.statSub}>Alerts</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statCard, styles.yellowCard]}
            onPress={() => router.push("/map")}
          >
            <Text style={styles.statIcon}>📈</Text>
            <Text style={styles.statLabel}>Warning</Text>
            <Text style={styles.statNumberYellow}>
              {summary?.warningZonesCount ?? 0}
            </Text>
            <Text style={styles.statSub}>Zones</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.statCard, styles.greenCard]}
            onPress={() => router.push("/cameras")}
          >
            <Text style={styles.statIcon}>📶</Text>
            <Text style={styles.statLabel}>Online</Text>
            <Text style={styles.statNumberGreen}>
              {summary?.onlineCamerasCount ?? 0}
            </Text>
            <Text style={styles.statSub}>Cameras</Text>
          </TouchableOpacity>
        </View>

        {/* Zone Status */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Zone Status</Text>
            <TouchableOpacity onPress={() => router.push("/map")}>
              <Text style={styles.link}>View Map ›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.zoneGrid}>
            {(summary?.zones ?? []).map((zone) => {
              const zoneStyle = ZONE_BOX_STYLES[zone.status];
              return (
                <TouchableOpacity
                  key={zone.id}
                  style={[styles.zoneBox, zoneStyle.box]}
                  onPress={() => router.push("/alerts")}
                >
                  <Text style={styles.zoneText}>{zone.code}</Text>
                  <Text style={[styles.zoneStatusText, zoneStyle.text]}>
                    {zone.status}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Recent Detections */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Detections</Text>
            <TouchableOpacity onPress={() => router.push("/alerts")}>
              <Text style={styles.link}>All Alerts ›</Text>
            </TouchableOpacity>
          </View>

          {(summary?.recentDetections ?? []).map((item) => (
            <Detection
              key={item.id}
              animal={`${item.icon} ${item.animal} ×${item.count}`}
              zone={`${item.zone_name} · ${formatTimeAgo(item.detected_at)}`}
              color={
                item.status === "resolved"
                  ? "#4ade80"
                  : item.severity === "Critical"
                    ? "#ff6b6b"
                    : "#facc15"
              }
            />
          ))}
        </View>

        {/* Quick Actions */}
        <Text style={styles.quickTitle}>Quick Actions</Text>
        <View style={styles.quickActions}>
          <QuickButton title="Alerts" onPress={() => router.push("/alerts")} />
          <QuickButton title="Cameras" onPress={() => router.push("/cameras")} />
          <QuickButton title="Map" onPress={() => router.push("/map")} />
          <QuickButton title="Reports" onPress={() => router.push("/reports")} />
          <QuickButton title="Settings" onPress={() => router.push("/settings")} />
          <QuickButton title="Users" onPress={() => router.push("/users")} />
          <QuickButton
            title="Hospital Aid"
            onPress={() => router.push("/hospital-aid")}
          />
          <QuickButton
            title="Emergency"
            onPress={() => router.push("/emergency")}
          />
          <QuickButton
            title="Financial Aid"
            onPress={() => router.push("/financial-aid")}
          />
          <QuickButton
            title="GeoFence"
            onPress={() => router.push("/geofence")}
          />
        </View>
      </ScrollView>

      <BottomNav active="/dashboard" />
    </View>
  );
}

function Detection({
  animal,
  zone,
  color,
}: {
  animal: string;
  zone: string;
  color: string;
}) {
  return (
    <TouchableOpacity
      style={styles.detectRow}
      onPress={() => router.push("/alerts")}
    >
      <View>
        <Text style={styles.detectAnimal}>{animal}</Text>
        <Text style={styles.detectZone}>{zone}</Text>
      </View>
      <View style={[styles.statusDot, { backgroundColor: color }]} />
    </TouchableOpacity>
  );
}

function QuickButton({
  title,
  onPress,
}: {
  title: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.quickButton} onPress={onPress}>
      <Text style={styles.quickButtonText}>{title}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#021a0b",
    paddingHorizontal: 20,
  },
  greeting: {
    color: "#9db39d",
    fontSize: 16,
    marginTop: 50,
  },
  name: {
    color: "white",
    fontSize: 34,
    fontWeight: "700",
    marginTop: 5,
  },
  systemRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    marginBottom: 25,
  },
  greenDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#4ade80",
    marginRight: 8,
  },
  systemText: {
    color: "#4ade80",
    fontSize: 16,
    fontWeight: "600",
  },
  errorBanner: {
    backgroundColor: "#3a1414",
    borderWidth: 1,
    borderColor: "#cf4242",
    borderRadius: 14,
    padding: 12,
    marginBottom: 16,
  },
  errorBannerText: { color: "#fca5a5", fontSize: 13, fontWeight: "600" },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 25,
  },
  statCard: {
    width: "31%",
    borderRadius: 20,
    padding: 16,
    minHeight: 150,
  },
  redCard: { backgroundColor: "#3a1414" },
  yellowCard: { backgroundColor: "#3a2e10" },
  greenCard: { backgroundColor: "#13261a" },
  statIcon: { fontSize: 24 },
  statLabel: { color: "#ddd", marginTop: 12, fontSize: 16 },
  statNumberRed: { color: "#ff6b6b", fontSize: 34, fontWeight: "700" },
  statNumberYellow: { color: "#facc15", fontSize: 34, fontWeight: "700" },
  statNumberGreen: { color: "#4ade80", fontSize: 34, fontWeight: "700" },
  statSub: { color: "#ccc", fontSize: 16 },
  sectionCard: {
    backgroundColor: "#13261a",
    borderRadius: 28,
    padding: 22,
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 18,
  },
  sectionTitle: { color: "white", fontSize: 22, fontWeight: "700" },
  link: { color: "#4ade80", fontSize: 16, fontWeight: "700" },
  zoneGrid: { gap: 14 },
  zoneBox: {
    borderRadius: 16,
    padding: 18,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  zoneText: { color: "white", fontWeight: "700", fontSize: 18 },
  zoneStatusText: { fontWeight: "700", fontSize: 18 },
  detectRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  detectAnimal: { color: "white", fontSize: 20, fontWeight: "700" },
  detectZone: { color: "#9db39d", fontSize: 16, marginTop: 5 },
  statusDot: { width: 18, height: 18, borderRadius: 9 },
  quickTitle: {
    color: "white",
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 18,
  },
  quickActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  quickButton: {
    width: "48%",
    backgroundColor: "#1a3324",
    padding: 22,
    borderRadius: 18,
    marginBottom: 15,
    alignItems: "center",
  },
  quickButtonText: { color: "#4ade80", fontSize: 18, fontWeight: "700" },
});
