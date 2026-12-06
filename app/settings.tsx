import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import { authService, settingsService } from "@/services/api";
import type { FarmSettings } from "@/services/types";

export default function SettingsScreen() {
  const [settings, setSettings] = useState<FarmSettings | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    settingsService
      .get()
      .then(setSettings)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load settings"),
      );
  }, []);

  const updateField = async (patch: Partial<Omit<FarmSettings, "id">>) => {
    setSavedMsg(null);
    setError(null);
    try {
      const updated = await settingsService.update(patch);
      setSettings(updated);
      setSavedMsg("Settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings");
    }
  };

  const handleLogout = async () => {
    await authService.signOut();
    router.replace("/");
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Settings</Text>

        {settings && (
          <>
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Farm & System</Text>
              <Text style={styles.label}>Farm Name</Text>
              <TextInput
                style={styles.input}
                value={settings.farm_name}
                onChangeText={(farm_name) =>
                  setSettings({ ...settings, farm_name })
                }
                onEndEditing={() =>
                  updateField({ farm_name: settings.farm_name })
                }
              />

              <ToggleRow
                label="System Monitoring Online"
                value={settings.system_online}
                onChange={(system_online) => updateField({ system_online })}
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Alert Notifications</Text>
              <ToggleRow
                label="Push Notifications"
                value={settings.push_alerts_enabled}
                onChange={(push_alerts_enabled) =>
                  updateField({ push_alerts_enabled })
                }
              />
              <ToggleRow
                label="SMS Intrusion Alerts"
                value={settings.sms_alerts_enabled}
                onChange={(sms_alerts_enabled) =>
                  updateField({ sms_alerts_enabled })
                }
              />
              <ToggleRow
                label="Critical Deterrent Siren"
                value={settings.critical_siren_enabled}
                onChange={(critical_siren_enabled) =>
                  updateField({ critical_siren_enabled })
                }
              />
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Shortcuts</Text>
              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => router.push("/geofence")}
              >
                <Text style={styles.linkText}>GeoFence Boundary Config</Text>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.linkRow}
                onPress={() => router.push("/users")}
              >
                <Text style={styles.linkText}>Manage Team Users</Text>
                <Text style={styles.chevron}>›</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {error && <Text style={styles.errorText}>⚠️ {error}</Text>}
        {savedMsg && <Text style={styles.savedText}>{savedMsg}</Text>}

        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <BottomNav active="/settings" />
    </SafeAreaView>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: "#1f2937", true: "#4ade80" }}
        thumbColor="white"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08" },
  content: { padding: 20, paddingBottom: 110 },
  title: {
    color: "white",
    fontSize: 32,
    fontWeight: "800",
    marginTop: 10,
    marginBottom: 20,
  },
  card: {
    backgroundColor: "#111f16",
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  sectionTitle: {
    color: "#84cc16",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  label: { color: "#9ca3af", fontSize: 13, marginBottom: 6 },
  input: {
    backgroundColor: "#1b3324",
    color: "white",
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  toggleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#1b3324",
  },
  toggleLabel: { color: "white", fontSize: 15, fontWeight: "600" },
  linkRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#1b3324",
  },
  linkText: { color: "white", fontSize: 15, fontWeight: "600" },
  chevron: { color: "#84cc16", fontSize: 22 },
  errorText: {
    color: "#fca5a5",
    textAlign: "center",
    marginBottom: 12,
    fontWeight: "600",
  },
  savedText: {
    color: "#4ade80",
    textAlign: "center",
    marginBottom: 12,
    fontWeight: "600",
  },
  logoutBtn: {
    backgroundColor: "#3a1414",
    borderWidth: 1,
    borderColor: "#7f1d1d",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
  },
  logoutText: { color: "#ff6b6b", fontSize: 16, fontWeight: "700" },
});
