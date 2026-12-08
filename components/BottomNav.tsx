import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";

type TabRoute = "/dashboard" | "/alerts" | "/cameras" | "/map" | "/settings";

const TABS: {
  route: TabRoute;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { route: "/dashboard", label: "Dashboard", icon: "grid-outline" },
  { route: "/alerts", label: "Alerts", icon: "notifications-outline" },
  { route: "/cameras", label: "Cameras", icon: "camera-outline" },
  { route: "/map", label: "Map", icon: "map-outline" },
  { route: "/settings", label: "Settings", icon: "settings-outline" },
];

export function BottomNav({ active }: { active: TabRoute }) {
  return (
    <View style={styles.bottomNav}>
      {TABS.map((tab) => {
        const isActive = tab.route === active;
        return (
          <TouchableOpacity
            key={tab.route}
            style={styles.navItem}
            onPress={() => {
              if (!isActive) router.push(tab.route);
            }}
          >
            <Ionicons
              name={tab.icon}
              size={22}
              color={isActive ? "#4ade80" : "#9db39d"}
            />
            <Text style={[styles.navText, isActive && styles.activeNavText]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bottomNav: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    backgroundColor: "#0b1a10",
    borderTopWidth: 1,
    borderTopColor: "#1f3a28",
    flexDirection: "row",
    justifyContent: "space-around",
    paddingVertical: 14,
  },
  navItem: {
    alignItems: "center",
  },
  navText: {
    color: "#9db39d",
    fontSize: 12,
    marginTop: 4,
    fontWeight: "600",
  },
  activeNavText: {
    color: "#4ade80",
    fontWeight: "700",
  },
});
