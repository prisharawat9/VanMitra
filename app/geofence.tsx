import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { geofenceService, settingsService } from "@/services/api";
import type { Zone } from "@/services/types";

export default function Geofence() {
  const [zones, setZones] = useState<Zone[]>([]);
  const [lat, setLat] = useState("23.412");
  const [lng, setLng] = useState("85.440");
  const [radius, setRadius] = useState("500");
  const [buffer, setBuffer] = useState("100");
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([settingsService.get(), geofenceService.listZones()]).then(
      ([settings, zoneList]) => {
        setLat(String(settings.geofence_center_lat));
        setLng(String(settings.geofence_center_lng));
        setRadius(String(settings.geofence_radius_meters));
        setBuffer(String(settings.warning_buffer_meters));
        setZones(zoneList);
      },
    );
  }, []);

  const handleSave = async () => {
    setSavedMsg(null);
    await settingsService.update({
      geofence_center_lat: Number(lat) || 23.412,
      geofence_center_lng: Number(lng) || 85.44,
      geofence_radius_meters: Math.max(50, Number(radius) || 500),
      warning_buffer_meters: Math.max(10, Number(buffer) || 100),
    });
    setSavedMsg("GeoFence boundary updated.");
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>GeoFence Boundary</Text>

        <View style={styles.card}>
          <Text style={styles.label}>Center Latitude</Text>
          <TextInput
            style={styles.input}
            value={lat}
            onChangeText={setLat}
            keyboardType="numeric"
          />

          <Text style={styles.label}>Center Longitude</Text>
          <TextInput
            style={styles.input}
            value={lng}
            onChangeText={setLng}
            keyboardType="numeric"
          />

          <Text style={styles.label}>Fence Radius (meters)</Text>
          <TextInput
            style={styles.input}
            value={radius}
            onChangeText={setRadius}
            keyboardType="numeric"
          />

          <Text style={styles.label}>Warning Buffer (meters)</Text>
          <TextInput
            style={styles.input}
            value={buffer}
            onChangeText={setBuffer}
            keyboardType="numeric"
          />

          {savedMsg && <Text style={styles.savedText}>{savedMsg}</Text>}

          <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
            <Text style={styles.saveBtnText}>Save Boundary</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Monitored Zones</Text>
          {zones.map((z) => (
            <View key={z.id} style={styles.zoneRow}>
              <View>
                <Text style={styles.zoneCode}>{z.code}</Text>
                <Text style={styles.zoneMeta}>
                  {z.name} • {z.radius_meters}m
                </Text>
              </View>
              <Text style={styles.zoneStatus}>{z.status}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08" },
  content: { padding: 20, paddingBottom: 40 },
  back: { color: "#84cc16", fontSize: 16, marginBottom: 16 },
  title: { color: "white", fontSize: 30, fontWeight: "800", marginBottom: 20 },
  card: {
    backgroundColor: "#111f16",
    borderRadius: 20,
    padding: 18,
    marginBottom: 18,
  },
  sectionTitle: {
    color: "#84cc16",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  label: { color: "#9ca3af", fontSize: 13, marginTop: 10, marginBottom: 6 },
  input: {
    backgroundColor: "#1b3324",
    color: "white",
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
  },
  savedText: { color: "#4ade80", marginTop: 12, fontWeight: "600" },
  saveBtn: {
    backgroundColor: "#4ade80",
    borderRadius: 14,
    padding: 14,
    marginTop: 18,
    alignItems: "center",
  },
  saveBtnText: { color: "#021a0b", fontWeight: "700", fontSize: 16 },
  zoneRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1b3324",
  },
  zoneCode: { color: "white", fontSize: 16, fontWeight: "700" },
  zoneMeta: { color: "#9ca3af", fontSize: 13 },
  zoneStatus: { color: "#84cc16", fontWeight: "700" },
});
