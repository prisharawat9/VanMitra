import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { Platform } from "react-native";

const rawSupabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? "").trim();
let supabaseUrl = "";
try {
  if (rawSupabaseUrl) {
    supabaseUrl = new URL(rawSupabaseUrl).origin;
  }
} catch {
  supabaseUrl = rawSupabaseUrl.replace(/\/+$/, "");
}
const supabaseAnonKey = (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

export const isSupabaseConfigured =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl.includes("YOUR_PROJECT_REF") &&
  !supabaseAnonKey.includes("YOUR_SUPABASE_ANON_KEY");

const storage =
  Platform.OS === "web"
    ? undefined
    : {
        getItem: (key: string) => AsyncStorage.getItem(key),
        setItem: (key: string, value: string) => AsyncStorage.setItem(key, value),
        removeItem: (key: string) => AsyncStorage.removeItem(key),
      };

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: Platform.OS === "web",
      },
    })
  : null;
