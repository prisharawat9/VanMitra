import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import { reportsService } from "@/services/api";
import type { ReportSummary } from "@/services/types";

export default function ReportsScreen() {
  const [report, setReport] = useState<ReportSummary | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    try {
      setError(null);
      const data = await reportsService.getSummary();
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load reports");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor="#4ade80"
            onRefresh={() => {
              setRefreshing(true);
              loadReports();
            }}
          />
        }
      >
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Intrusion Reports</Text>
        {error && <Text style={styles.errorText}>⚠️ {error}</Text>}

        <View style={styles.summaryRow}>
          <View style={styles.statBox}>
            <Text style={styles.statValue}>{report?.totalAlerts ?? 0}</Text>
            <Text style={styles.statLabel}>Total Events</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: "#ff6b6b" }]}>
              {report?.criticalCount ?? 0}
            </Text>
            <Text style={styles.statLabel}>Critical</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: "#facc15" }]}>
              {report?.warningCount ?? 0}
            </Text>
            <Text style={styles.statLabel}>Warning</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={[styles.statValue, { color: "#4ade80" }]}>
              {report?.resolvedCount ?? 0}
            </Text>
            <Text style={styles.statLabel}>Resolved</Text>
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Detections by Animal</Text>
          {(report?.byAnimal ?? []).map((item) => (
            <View key={item.animal} style={styles.row}>
              <Text style={styles.rowLabel}>
                {item.icon} {item.animal}
              </Text>
              <Text style={styles.rowValue}>{item.count} sighted</Text>
            </View>
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Alerts by Zone</Text>
          {(report?.byZone ?? []).map((item) => (
            <View key={item.zone} style={styles.row}>
              <Text style={styles.rowLabel}>{item.zone}</Text>
              <Text style={styles.rowValue}>{item.count} alerts</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      <BottomNav active="/dashboard" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08" },
  content: { padding: 20, paddingBottom: 110 },
  back: { color: "#84cc16", fontSize: 16, marginBottom: 14 },
  title: { color: "white", fontSize: 30, fontWeight: "800", marginBottom: 20 },
  errorText: { color: "#fca5a5", marginBottom: 14, fontWeight: "600" },
  summaryRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  statBox: {
    width: "48%",
    backgroundColor: "#111f16",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  statValue: { color: "white", fontSize: 28, fontWeight: "800" },
  statLabel: { color: "#9ca3af", marginTop: 4, fontSize: 13 },
  card: {
    backgroundColor: "#111f16",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  cardTitle: {
    color: "#84cc16",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1b3324",
  },
  rowLabel: { color: "white", fontSize: 16, fontWeight: "600" },
  rowValue: { color: "#4ade80", fontSize: 15, fontWeight: "700" },
});
