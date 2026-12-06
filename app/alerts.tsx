import { useCallback, useEffect, useState } from "react";
import {
  FlatList,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import { alertsService } from "@/services/api";
import { formatTimeAgo } from "@/services/time";
import type { AlertItem, AlertStatus } from "@/services/types";

const SEVERITY_FILTERS = ["Critical", "Warning"];
const ZONE_FILTERS = ["Zone A", "Zone B", "Zone C", "Zone D"];
const ANIMAL_FILTERS = ["Elephant", "Monkey", "Boar", "Dog", "Peacock"];

export default function Alerts() {
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [selectedFilter, setSelectedFilter] = useState("All");
  const [showFilters, setShowFilters] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAlerts = useCallback(async () => {
    try {
      setError(null);
      const data = await alertsService.list();
      setAlerts(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load alerts");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
    const unsubscribe = alertsService.subscribe(loadAlerts);
    return unsubscribe;
  }, [loadAlerts]);

  const filteredData = alerts.filter((item) => {
    if (selectedFilter === "All") return true;
    if (selectedFilter === "Critical" || selectedFilter === "Warning") {
      return item.severity === selectedFilter;
    }
    if (ZONE_FILTERS.includes(selectedFilter)) {
      return item.zone_name === selectedFilter;
    }
    return item.animal === selectedFilter;
  });

  const cycleAlertStatus = async (item: AlertItem) => {
    setError(null);
    const nextStatus: AlertStatus =
      item.status === "active"
        ? "acknowledged"
        : item.status === "acknowledged"
          ? "resolved"
          : "active";

    try {
      const updated = await alertsService.updateStatus(item.id, nextStatus);
      setAlerts((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update alert status",
      );
    }
  };

  const handleCreateTestAlert = async () => {
    setError(null);
    try {
      const created = await alertsService.createTestAlert();
      setAlerts((prev) => [created, ...prev]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create test alert",
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Alerts</Text>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.testAlertBtn}
            onPress={handleCreateTestAlert}
          >
            <Text style={styles.testAlertText}>+ Test</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.filterBtn}
            onPress={() => setShowFilters(!showFilters)}
          >
            <Text style={styles.filterText}>Filter ▼</Text>
          </TouchableOpacity>
        </View>
      </View>

      {error && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>⚠️ {error}</Text>
        </View>
      )}

      {showFilters && (
        <View style={styles.dropdown}>
          <FilterGroup
            title="🚨 Severity"
            options={SEVERITY_FILTERS}
            onSelect={(opt) => {
              setSelectedFilter(opt);
              setShowFilters(false);
            }}
          />
          <FilterGroup
            title="📍 Zones"
            options={ZONE_FILTERS}
            onSelect={(opt) => {
              setSelectedFilter(opt);
              setShowFilters(false);
            }}
          />
          <FilterGroup
            title="🐾 Animals"
            options={ANIMAL_FILTERS}
            onSelect={(opt) => {
              setSelectedFilter(opt);
              setShowFilters(false);
            }}
          />
          <TouchableOpacity
            style={styles.clearFilter}
            onPress={() => {
              setSelectedFilter("All");
              setShowFilters(false);
            }}
          >
            <Text style={styles.clearFilterText}>Clear Filter</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.activeFilterBox}>
        <Text style={styles.activeFilterText}>
          Showing: {selectedFilter} ({filteredData.length}) • Tap card to update status
        </Text>
      </View>

      <FlatList
        data={filteredData}
        keyExtractor={(item) => item.id}
        refreshing={refreshing}
        onRefresh={() => {
          setRefreshing(true);
          loadAlerts();
        }}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingBottom: 120,
        }}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              No alerts match "{selectedFilter}". Tap "+ Test" to simulate an alert.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const cardStyle =
            item.severity === "Critical"
              ? styles.criticalCard
              : styles.warningCard;
          const badgeStyle =
            item.severity === "Critical"
              ? styles.criticalBadge
              : styles.warningBadge;

          return (
            <TouchableOpacity
              style={[styles.alertCard, cardStyle]}
              onPress={() => cycleAlertStatus(item)}
            >
              <View style={styles.leftSection}>
                <View style={styles.iconBox}>
                  <Text style={styles.icon}>{item.icon}</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.row}>
                    <Text style={styles.animal}>
                      {item.animal} ×{item.count}
                    </Text>

                    <View style={badgeStyle}>
                      <Text style={styles.badgeText}>{item.severity}</Text>
                    </View>

                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>
                        {item.status.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.location}>
                    {item.zone_name} · {item.location}
                  </Text>
                  <Text style={styles.time}>
                    {formatTimeAgo(item.detected_at)}
                  </Text>
                </View>
              </View>

              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          );
        }}
      />

      <BottomNav active="/alerts" />
    </SafeAreaView>
  );
}

function FilterGroup({
  title,
  options,
  onSelect,
}: {
  title: string;
  options: string[];
  onSelect: (option: string) => void;
}) {
  return (
    <View>
      <Text style={styles.groupTitle}>{title}</Text>
      {options.map((option) => (
        <TouchableOpacity
          key={option}
          style={styles.dropdownItem}
          onPress={() => onSelect(option)}
        >
          <Text style={styles.dropdownText}>{option}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 20,
    marginBottom: 10,
  },
  title: { color: "white", fontSize: 34, fontWeight: "800" },
  headerActions: { flexDirection: "row", gap: 8, alignItems: "center" },
  testAlertBtn: {
    backgroundColor: "#1b3324",
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 30,
  },
  testAlertText: { color: "#4ade80", fontWeight: "700" },
  filterBtn: {
    backgroundColor: "#111f16",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 30,
  },
  filterText: { color: "#84cc16", fontWeight: "700" },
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
  emptyCard: {
    backgroundColor: "#111f16",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
  },
  emptyText: { color: "#9ca3af", textAlign: "center" },
  dropdown: {
    backgroundColor: "#111f16",
    marginHorizontal: 20,
    borderRadius: 15,
    marginBottom: 15,
    overflow: "hidden",
  },
  groupTitle: {
    color: "#84cc16",
    fontSize: 13,
    fontWeight: "700",
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: "#0b1510",
    borderBottomWidth: 1,
    borderBottomColor: "#1b3324",
  },
  dropdownItem: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderBottomWidth: 1,
    borderBottomColor: "#1b3324",
  },
  dropdownText: { color: "white", fontSize: 15 },
  clearFilter: {
    backgroundColor: "#1a3324",
    paddingVertical: 14,
    alignItems: "center",
  },
  clearFilterText: { color: "#84cc16", fontWeight: "700", fontSize: 14 },
  activeFilterBox: { marginHorizontal: 20, marginBottom: 15 },
  activeFilterText: { color: "#84cc16", fontWeight: "700", fontSize: 13 },
  alertCard: {
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  criticalCard: {
    backgroundColor: "#1c0d0d",
    borderWidth: 1,
    borderColor: "#3d1a1a",
  },
  warningCard: {
    backgroundColor: "#1c170d",
    borderWidth: 1,
    borderColor: "#3d301a",
  },
  leftSection: { flexDirection: "row", flex: 1 },
  iconBox: {
    width: 55,
    height: 55,
    borderRadius: 15,
    backgroundColor: "#141414",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 14,
  },
  icon: { fontSize: 26 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    flexWrap: "wrap",
    gap: 6,
  },
  animal: { color: "white", fontSize: 18, fontWeight: "700", marginRight: 4 },
  criticalBadge: {
    backgroundColor: "#cf4242",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  warningBadge: {
    backgroundColor: "#ca8a04",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: { color: "white", fontSize: 11, fontWeight: "700" },
  statusPill: {
    backgroundColor: "#1f2937",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillText: { color: "#d1d5db", fontSize: 10, fontWeight: "700" },
  location: { color: "#9ca3af", fontSize: 14 },
  time: { color: "#6b7280", fontSize: 12, marginTop: 4 },
  chevron: { color: "#6b7280", fontSize: 28 },
});
