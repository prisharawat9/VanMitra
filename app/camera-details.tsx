import { router, useLocalSearchParams } from "expo-router";
import {
    SafeAreaView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export default function CameraDetails() {
  const params = useLocalSearchParams();

  return (
    <SafeAreaView style={styles.container}>
      <TouchableOpacity onPress={() => router.back()}>
        <Text style={styles.back}>← Back</Text>
      </TouchableOpacity>

      <Text style={styles.title}>{params.name}</Text>

      <View style={styles.feedBox}>
        <Text style={styles.feedText}>LIVE FEED PLACEHOLDER</Text>
      </View>

      <View style={styles.infoCard}>
        <Text style={styles.label}>Zone</Text>

        <Text style={styles.value}>{params.zone}</Text>

        <Text style={styles.label}>Location</Text>

        <Text style={styles.value}>{params.location}</Text>

        <Text style={styles.label}>Last Animal Detected</Text>

        <Text style={styles.value}>{params.animal}</Text>

        <Text style={styles.label}>Status</Text>

        <Text
          style={[
            styles.value,
            {
              color: params.status === "Online" ? "#22c55e" : "#ef4444",
            },
          ]}
        >
          {params.status}
        </Text>

        <Text style={styles.label}>Last Detection</Text>

        <Text style={styles.value}>{params.lastDetection}</Text>
      </View>

      <TouchableOpacity
        style={styles.controlBtn}
        onPress={() => router.push("/cameras")}
      >
        <Text style={styles.controlBtnText}>Open PTZ Controls ›</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#050c08",
    padding: 20,
  },

  back: {
    color: "#84cc16",
    fontSize: 16,
    marginBottom: 20,
  },

  title: {
    color: "white",
    fontSize: 30,
    fontWeight: "800",
    marginBottom: 20,
  },

  feedBox: {
    height: 220,
    borderRadius: 20,
    backgroundColor: "#111f16",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
  },

  feedText: {
    color: "#84cc16",
    fontSize: 18,
    fontWeight: "700",
  },

  infoCard: {
    backgroundColor: "#111f16",
    borderRadius: 20,
    padding: 20,
  },

  label: {
    color: "#9ca3af",
    marginTop: 10,
  },

  value: {
    color: "white",
    fontSize: 18,
    fontWeight: "700",
  },

  controlBtn: {
    backgroundColor: "#4ade80",
    borderRadius: 14,
    padding: 15,
    marginTop: 18,
    alignItems: "center",
  },

  controlBtnText: {
    color: "#021a0b",
    fontSize: 16,
    fontWeight: "800",
  },
});
