import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import { authService } from "@/services/api";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async () => {
    setError(null);
    if (!authService.isConfigured) {
      router.replace("/dashboard");
      return;
    }

    if (!email.trim() || !password) {
      setError("Please enter both email and password.");
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        await authService.signUp(email, password, fullName);
      } else {
        await authService.signIn(email, password);
      }
      router.replace("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.logoBox}>
        <Text style={styles.logo}>🌾</Text>
      </View>

      <Text style={styles.title}>Van Mitra</Text>
      <Text style={styles.subtitle}>DETECT • ALERT • PROTECT</Text>

      <View style={styles.statsRow}>
        <View>
          <Text style={styles.statNumber}>24/7</Text>
          <Text style={styles.statLabel}>Monitoring</Text>
        </View>
        <View>
          <Text style={styles.statNumber}>AI</Text>
          <Text style={styles.statLabel}>Powered</Text>
        </View>
        <View>
          <Text style={styles.statNumber}>4</Text>
          <Text style={styles.statLabel}>Zones Active</Text>
        </View>
      </View>

      <View style={styles.form}>
        {isSignUp && (
          <>
            <Text style={styles.label}>FULL NAME</Text>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Rajan Farmer"
              placeholderTextColor="#9ca3af"
            />
          </>
        )}

        <Text style={styles.label}>EMAIL</Text>
        <TextInput
          style={styles.input}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="farmer@vanmitra.in"
          placeholderTextColor="#9ca3af"
        />

        <Text style={styles.label}>PASSWORD</Text>
        <TextInput
          secureTextEntry
          style={styles.input}
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          placeholderTextColor="#9ca3af"
        />

        {error && <Text style={styles.errorText}>{error}</Text>}

        <TouchableOpacity
          style={[styles.button, loading && { opacity: 0.7 }]}
          disabled={loading}
          onPress={handleAuth}
        >
          {loading ? (
            <ActivityIndicator color="#021a0b" />
          ) : (
            <Text style={styles.buttonText}>
              {isSignUp ? "Create Account" : "Login"}
            </Text>
          )}
        </TouchableOpacity>

        {authService.isConfigured ? (
          <TouchableOpacity
            style={styles.switchModeBtn}
            onPress={() => {
              setIsSignUp(!isSignUp);
              setError(null);
            }}
          >
            <Text style={styles.switchModeText}>
              {isSignUp
                ? "Already have an account? Login"
                : "New farmer? Create an account"}
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.switchModeBtn}
            onPress={() => router.replace("/dashboard")}
          >
            <Text style={styles.switchModeText}>
              Demo Mode Active (configure .env for live Supabase)
            </Text>
          </TouchableOpacity>
        )}
      </View>

      <Text style={styles.footer}>
        {authService.isConfigured
          ? "🟢 System Online • Supabase Connected"
          : "🟡 Offline Demo Mode • Add Supabase .env"}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#021a0b",
    padding: 25,
    justifyContent: "center",
  },
  logoBox: {
    alignItems: "center",
    marginBottom: 20,
  },
  logo: {
    fontSize: 70,
  },
  title: {
    color: "white",
    fontSize: 42,
    fontWeight: "700",
    textAlign: "center",
  },
  subtitle: {
    color: "#8fb08f",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 30,
    letterSpacing: 2,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 40,
  },
  statNumber: {
    color: "#4ade80",
    fontSize: 24,
    fontWeight: "700",
    textAlign: "center",
  },
  statLabel: {
    color: "#9ca3af",
    textAlign: "center",
  },
  form: {
    backgroundColor: "#0d2816",
    borderRadius: 25,
    padding: 20,
  },
  label: {
    color: "#7ca17c",
    marginBottom: 8,
    marginTop: 15,
  },
  input: {
    backgroundColor: "#173522",
    borderRadius: 15,
    padding: 15,
    color: "white",
  },
  errorText: {
    color: "#f87171",
    marginTop: 12,
    fontSize: 13,
    fontWeight: "600",
  },
  button: {
    backgroundColor: "#4ade80",
    marginTop: 25,
    padding: 18,
    borderRadius: 18,
    alignItems: "center",
  },
  buttonText: {
    textAlign: "center",
    fontWeight: "700",
    fontSize: 18,
    color: "#021a0b",
  },
  switchModeBtn: {
    marginTop: 14,
    alignItems: "center",
  },
  switchModeText: {
    color: "#8fb08f",
    fontSize: 13,
    fontWeight: "600",
  },
  footer: {
    color: "#7ca17c",
    textAlign: "center",
    marginTop: 25,
  },
});
