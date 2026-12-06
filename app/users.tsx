import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { BottomNav } from "@/components/BottomNav";
import { usersService } from "@/services/api";
import type { Profile, UserRole } from "@/services/types";

const ROLES: UserRole[] = ["admin", "farmer", "guard", "viewer"];

export default function UsersScreen() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    try {
      setError(null);
      const list = await usersService.list();
      setUsers(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load users");
    }
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const cycleRole = async (user: Profile) => {
    setError(null);
    try {
      const nextRole = ROLES[(ROLES.indexOf(user.role) + 1) % ROLES.length];
      const updated = await usersService.updateRole(user.id, nextRole);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update role");
    }
  };

  const toggleActive = async (user: Profile) => {
    setError(null);
    try {
      const updated = await usersService.toggleActive(user.id, !user.is_active);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update user access");
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.back}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.title}>Farm Team</Text>
        <Text style={styles.subtitle}>
          Tap role badge to cycle role or status badge to toggle access.
        </Text>
        {error && <Text style={styles.errorText}>⚠️ {error}</Text>}

        {users.map((user) => (
          <View key={user.id} style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{user.full_name}</Text>
              <Text style={styles.email}>{user.email}</Text>
              {user.phone && <Text style={styles.phone}>{user.phone}</Text>}
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                style={styles.roleBadge}
                onPress={() => cycleRole(user)}
              >
                <Text style={styles.roleText}>{user.role.toUpperCase()}</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.statusBadge,
                  !user.is_active && styles.inactiveBadge,
                ]}
                onPress={() => toggleActive(user)}
              >
                <Text style={styles.statusText}>
                  {user.is_active ? "ACTIVE" : "DISABLED"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      <BottomNav active="/settings" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050c08" },
  content: { padding: 20, paddingBottom: 110 },
  back: { color: "#84cc16", fontSize: 16, marginBottom: 14 },
  title: { color: "white", fontSize: 30, fontWeight: "800" },
  subtitle: { color: "#9ca3af", fontSize: 13, marginTop: 6, marginBottom: 20 },
  errorText: { color: "#fca5a5", marginBottom: 14, fontWeight: "600" },
  card: {
    backgroundColor: "#111f16",
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  name: { color: "white", fontSize: 18, fontWeight: "700" },
  email: { color: "#9ca3af", fontSize: 13, marginTop: 3 },
  phone: { color: "#6b7280", fontSize: 12, marginTop: 2 },
  actions: { alignItems: "flex-end", gap: 8 },
  roleBadge: {
    backgroundColor: "#1b3324",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  roleText: { color: "#84cc16", fontSize: 11, fontWeight: "700" },
  statusBadge: {
    backgroundColor: "#166534",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  inactiveBadge: { backgroundColor: "#7f1d1d" },
  statusText: { color: "white", fontSize: 11, fontWeight: "700" },
});
