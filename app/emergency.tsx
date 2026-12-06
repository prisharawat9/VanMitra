import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import {
  FIRST_AID_GUIDES,
  type InjurySeverity,
} from "@/data/firstAid";
import { dialEmergencyNumber } from "@/services/aid";
import { emergencyService } from "@/services/api";

const SEVERITIES: InjurySeverity[] = ["Low", "Moderate", "Critical"];

export default function EmergencyAssistantScreen() {
  const params = useLocalSearchParams<{
    lat?: string;
    lng?: string;
    locationName?: string;
    nearestHospital?: string;
  }>();

  const [selectedGuideId, setSelectedGuideId] = useState(
    FIRST_AID_GUIDES[0].id,
  );
  const [severity, setSeverity] = useState<InjurySeverity>(
    FIRST_AID_GUIDES[0].defaultSeverity,
  );
  const [sosLogged, setSosLogged] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeGuide =
    FIRST_AID_GUIDES.find((g) => g.id === selectedGuideId) ??
    FIRST_AID_GUIDES[0];
  const steps = activeGuide.stepsBySeverity[severity];

  const handleDial = async (num: string) => {
    setError(null);
    const opened = await dialEmergencyNumber(num);
    if (!opened) {
      setError(`Calling tel:${num} is not supported on this browser—dial ${num} on your phone.`);
    }
  };

  const handleLogSOS = async () => {
    setError(null);
    setSosLogged(null);
    try {
      const lat = params.lat ? Number(params.lat) : null;
      const lng = params.lng ? Number(params.lng) : null;

      await emergencyService.create({
        injury_type: activeGuide.label,
        severity,
        latitude: Number.isFinite(lat) ? lat : null,
        longitude: Number.isFinite(lng) ? lng : null,
        location_name: params.locationName || null,
        nearest_hospital: params.nearestHospital || null,
      });
      setSosLogged(
        `SOS logged for ${activeGuide.label} (${severity}). Team alerted.`,
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to log emergency SOS",
      );
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Emergency Assistant</Text>
        <Text style={styles.subtitle}>
          Select injury type and severity for immediate first-aid guidance.
        </Text>

        {/* Quick Emergency Dialing */}
        <View style={styles.callRow}>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => handleDial("108")}
          >
            <Text style={styles.callBtnText}>🚑 Ambulance (108)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.callBtn}
            onPress={() => handleDial("112")}
          >
            <Text style={styles.callBtnText}>📞 National SOS (112)</Text>
          </TouchableOpacity>
        </View>
        {error && <Text style={styles.errorText}>⚠️ {error}</Text>}

        {/* Injury Selector */}
        <Text style={styles.sectionLabel}>1. SELECT INJURY TYPE</Text>
        <View style={styles.chipGrid}>
          {FIRST_AID_GUIDES.map((guide) => {
            const active = guide.id === activeGuide.id;
            return (
              <TouchableOpacity
                key={guide.id}
                style={[styles.injuryChip, active && styles.injuryChipActive]}
                onPress={() => {
                  setSelectedGuideId(guide.id);
                  setSeverity(guide.defaultSeverity);
                }}
              >
                <Text
                  style={[
                    styles.injuryChipText,
                    active && { color: "#021a0b" },
                  ]}
                >
                  {guide.icon} {guide.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Severity Selector */}
        <Text style={styles.sectionLabel}>2. SELECT SEVERITY</Text>
        <View style={styles.severityRow}>
          {SEVERITIES.map((sev) => {
            const active = severity === sev;
            return (
              <TouchableOpacity
                key={sev}
                style={[
                  styles.severityChip,
                  active &&
                    (sev === "Critical"
                      ? styles.sevCritical
                      : sev === "Moderate"
                        ? styles.sevModerate
                        : styles.sevLow),
                ]}
                onPress={() => setSeverity(sev)}
              >
                <Text style={styles.severityText}>{sev}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* First-Aid Steps */}
        <View style={styles.guideCard}>
          <Text style={styles.guideTitle}>
            {activeGuide.icon} {activeGuide.label} • {severity} Steps
          </Text>
          {steps.map((step, idx) => (
            <View key={step} style={styles.stepRow}>
              <Text style={styles.stepNum}>{idx + 1}.</Text>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}

          <Text style={styles.doNotHeader}>⚠️ IMPORTANT PRECAUTIONS</Text>
          {activeGuide.doNot.map((item) => (
            <Text key={item} style={styles.doNotText}>
              • {item}
            </Text>
          ))}
        </View>

        {/* Log SOS to Supabase + Jump to Hospitals */}
        <TouchableOpacity style={styles.sosBtn} onPress={handleLogSOS}>
          <Text style={styles.sosBtnText}>🚨 Log Emergency SOS to Team</Text>
        </TouchableOpacity>
        {sosLogged && <Text style={styles.sosSuccess}>{sosLogged}</Text>}

        <TouchableOpacity
          style={styles.hospitalLinkBtn}
          onPress={() => router.push("/hospital-aid")}
        >
          <Text style={styles.hospitalLinkText}>🏥 Find Nearest Hospital ›</Text>
        </TouchableOpacity>
      </ScrollView>

      <BottomNav active="/dashboard" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08" },
  content: { padding: 20, paddingBottom: 110 },
  back: { color: "#84cc16", fontSize: 16, marginBottom: 12 },
  title: { color: "white", fontSize: 30, fontWeight: "800" },
  subtitle: { color: "#9ca3af", fontSize: 13, marginTop: 4, marginBottom: 16 },
  callRow: { flexDirection: "row", gap: 10, marginBottom: 18 },
  callBtn: {
    flex: 1,
    backgroundColor: "#dc2626",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  callBtnText: { color: "white", fontWeight: "800", fontSize: 13 },
  sectionLabel: {
    color: "#84cc16",
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 10,
  },
  chipGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 18,
  },
  injuryChip: {
    backgroundColor: "#111f16",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1b3324",
  },
  injuryChipActive: { backgroundColor: "#4ade80", borderColor: "#4ade80" },
  injuryChipText: { color: "white", fontWeight: "700", fontSize: 13 },
  severityRow: { flexDirection: "row", gap: 10, marginBottom: 18 },
  severityChip: {
    flex: 1,
    backgroundColor: "#111f16",
    paddingVertical: 11,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#1b3324",
  },
  sevLow: { backgroundColor: "#166534", borderColor: "#4ade80" },
  sevModerate: { backgroundColor: "#854d0e", borderColor: "#facc15" },
  sevCritical: { backgroundColor: "#7f1d1d", borderColor: "#ef4444" },
  severityText: { color: "white", fontWeight: "700" },
  guideCard: {
    backgroundColor: "#111f16",
    borderRadius: 18,
    padding: 18,
    marginBottom: 16,
  },
  guideTitle: {
    color: "#4ade80",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
  },
  stepRow: { flexDirection: "row", marginBottom: 10, gap: 8 },
  stepNum: { color: "#84cc16", fontWeight: "800", fontSize: 15 },
  stepText: { color: "white", flex: 1, fontSize: 14, lineHeight: 20 },
  doNotHeader: {
    color: "#facc15",
    fontWeight: "800",
    fontSize: 12,
    marginTop: 12,
    marginBottom: 6,
  },
  doNotText: { color: "#fca5a5", fontSize: 13, marginBottom: 4 },
  sosBtn: {
    backgroundColor: "#3a1414",
    borderWidth: 1,
    borderColor: "#cf4242",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginBottom: 10,
  },
  sosBtnText: { color: "#ff6b6b", fontWeight: "800", fontSize: 15 },
  sosSuccess: {
    color: "#4ade80",
    textAlign: "center",
    marginBottom: 10,
    fontWeight: "600",
  },
  errorText: {
    color: "#fca5a5",
    marginBottom: 12,
    fontWeight: "600",
    fontSize: 13,
  },
  hospitalLinkBtn: {
    backgroundColor: "#1b3324",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  hospitalLinkText: { color: "#4ade80", fontWeight: "700", fontSize: 15 },
});
