import { ALERTS_DATA } from "@/data/alerts";
import { CAMERAS_DATA } from "@/data/cameras";
import { haversineKm } from "./aid";
import { isSupabaseConfigured, supabase } from "./supabase";
import type {
  AlertItem,
  AlertStatus,
  Animal,
  Camera,
  DashboardSummary,
  EmergencyLog,
  FarmSettings,
  Profile,
  ReportSummary,
  UserRole,
  Zone,
} from "./types";

// ============================================================================
// IN-MEMORY FALLBACK STORE (used when Supabase env vars are not yet configured)
// ============================================================================
const demoZones: Zone[] = [
  { id: "z-a", code: "Zone A", name: "East Fence", status: "RED", preset_angle: 45, preset_tilt: 10, preset_zoom: 1, latitude: 23.4125, longitude: 85.4425, radius_meters: 250 },
  { id: "z-b", code: "Zone B", name: "Crop Area", status: "CLEAR", preset_angle: 120, preset_tilt: 20, preset_zoom: 2, latitude: 23.4105, longitude: 85.441, radius_meters: 250 },
  { id: "z-c", code: "Zone C", name: "West Fence", status: "CLEAR", preset_angle: 220, preset_tilt: 15, preset_zoom: 1, latitude: 23.4118, longitude: 85.4375, radius_meters: 250 },
  { id: "z-d", code: "Zone D", name: "North Perimeter", status: "WARNING", preset_angle: 300, preset_tilt: 5, preset_zoom: 3, latitude: 23.4145, longitude: 85.4402, radius_meters: 250 },
];

let demoCameras: Camera[] = CAMERAS_DATA.map((c, idx) => ({
  id: c.id,
  camera_code: `CAM-0${idx + 1}`,
  name: c.name,
  zone_id: demoZones.find((z) => z.code === c.zone)?.id ?? null,
  zone_name: c.zone,
  location: c.location,
  status: c.status as "Online" | "Offline",
  is_streaming: c.status === "Online",
  stream_url: null,
  angle: demoZones[idx]?.preset_angle ?? 90,
  tilt: demoZones[idx]?.preset_tilt ?? 0,
  zoom: demoZones[idx]?.preset_zoom ?? 1,
  mode: c.status === "Online" ? c.zone : "Manual",
  last_animal: c.animal,
  last_detection_at: new Date(Date.now() - (idx + 1) * 5 * 60_000).toISOString(),
}));

let demoAlerts: AlertItem[] = ALERTS_DATA.map((a, idx) => ({
  id: a.id,
  animal: a.animal,
  icon: a.icon,
  count: a.count,
  severity: a.severity as "Critical" | "Warning",
  zone_id: demoZones.find((z) => z.code === a.zone)?.id ?? null,
  zone_name: a.zone,
  location: a.location,
  camera_id: demoCameras[idx % demoCameras.length]?.id ?? null,
  source: "camera_ai",
  status: idx < 3 ? "active" : "acknowledged",
  notes: null,
  detected_at: new Date(Date.now() - (idx + 1) * 6 * 60_000).toISOString(),
  acknowledged_at: null,
}));

const demoAnimals: Animal[] = [
  { id: "1", name: "Cow 1", species: "Cow", icon: "🐄", collar_id: "GPS-COW-01", gps_online: true, latitude: 23.4122, longitude: 85.4402, status: "safe", last_seen_at: new Date().toISOString() },
  { id: "2", name: "Goat 2", species: "Goat", icon: "🐐", collar_id: "GPS-GOT-02", gps_online: true, latitude: 23.4156, longitude: 85.4425, status: "warning", last_seen_at: new Date().toISOString() },
  { id: "3", name: "Buffalo 1", species: "Buffalo", icon: "🐃", collar_id: "GPS-BUF-01", gps_online: true, latitude: 23.4112, longitude: 85.4392, status: "safe", last_seen_at: new Date().toISOString() },
  { id: "4", name: "Elephant 1", species: "Elephant", icon: "🐘", collar_id: "GPS-ELP-01", gps_online: true, latitude: 23.418, longitude: 85.4465, status: "outside", last_seen_at: new Date().toISOString() },
];

let demoSettings: FarmSettings = {
  id: "default-settings",
  farm_name: "Van Mitra Farm",
  system_online: true,
  geofence_center_lat: 23.412,
  geofence_center_lng: 85.44,
  geofence_radius_meters: 500,
  warning_buffer_meters: 100,
  push_alerts_enabled: true,
  sms_alerts_enabled: false,
  critical_siren_enabled: true,
  auto_scan_interval_sec: 30,
};

let demoProfiles: Profile[] = [
  { id: "u-1", email: "farmer@vanmitra.in", full_name: "Rajan Farmer", role: "admin", phone: "+91 98765 43210", is_active: true },
  { id: "u-2", email: "guard1@vanmitra.in", full_name: "Suresh Guard", role: "guard", phone: "+91 98111 22334", is_active: true },
  { id: "u-3", email: "field@vanmitra.in", full_name: "Meena Patel", role: "farmer", phone: "+91 98222 33445", is_active: true },
];

function recomputeDemoZones() {
  for (const zone of demoZones) {
    const active = demoAlerts.filter((a) => a.zone_name === zone.code && a.status === "active");
    if (active.some((a) => a.severity === "Critical")) {
      zone.status = "RED";
    } else if (active.some((a) => a.severity === "Warning")) {
      zone.status = "WARNING";
    } else {
      zone.status = "CLEAR";
    }
  }
}

async function useLiveSupabase(): Promise<boolean> {
  if (!isSupabaseConfigured || !supabase) return false;
  const { data } = await supabase.auth.getSession();
  return Boolean(data.session);
}

// ============================================================================
// AUTH SERVICE
// ============================================================================
export const authService = {
  isConfigured: isSupabaseConfigured,

  async ensureProfile(fallbackName?: string): Promise<Profile | null> {
    if (!supabase) return null;
    const { data: authData } = await supabase.auth.getUser();
    const user = authData.user;
    if (!user) return null;

    const { data: existing } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    if (existing) return existing as Profile;

    const fullName =
      fallbackName?.trim() ||
      (typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : "") ||
      (user.email ? user.email.split("@")[0] : "Farmer");

    const { data: inserted, error } = await supabase
      .from("profiles")
      .upsert(
        {
          id: user.id,
          email: user.email ?? "",
          full_name: fullName,
          role: "farmer",
          is_active: true,
        },
        { onConflict: "id" },
      )
      .select()
      .maybeSingle();

    if (error) return null;
    return (inserted as Profile) ?? null;
  },

  async signIn(email: string, password: string) {
    if (!supabase) {
      throw new Error("Supabase env vars are not configured. Use Demo Mode or add .env keys.");
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    await this.ensureProfile().catch(() => null);
    return data;
  },

  async signUp(email: string, password: string, fullName: string) {
    if (!supabase) {
      throw new Error("Supabase env vars are not configured.");
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim() || "Farmer", role: "farmer" } },
    });
    if (error) throw error;
    if (data.session) {
      await this.ensureProfile(fullName).catch(() => null);
    }
    return data;
  },

  async resendConfirmation(email: string) {
    if (!supabase) {
      throw new Error("Supabase env vars are not configured.");
    }
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
    });
    if (error) throw error;
  },

  async signOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
  },

  async getCurrentProfile(): Promise<Profile | null> {
    if (await useLiveSupabase()) {
      const { data: authData } = await supabase!.auth.getUser();
      if (!authData.user) return null;
      const { data, error } = await supabase!
        .from("profiles")
        .select("*")
        .eq("id", authData.user.id)
        .maybeSingle();
      if (error) throw error;
      return data;
    }
    return demoProfiles[0];
  },
};

// ============================================================================
// DASHBOARD SERVICE
// ============================================================================
export const dashboardService = {
  getDemoSummary(): DashboardSummary {
    recomputeDemoZones();
    return {
      farmerName: demoProfiles[0].full_name,
      systemOnline: demoSettings.system_online,
      activeAlertsCount: demoAlerts.filter((a) => a.status === "active").length,
      warningZonesCount: demoZones.filter(
        (z) => z.status === "WARNING" || z.status === "RED",
      ).length,
      onlineCamerasCount: demoCameras.filter((c) => c.status === "Online").length,
      zones: [...demoZones],
      recentDetections: demoAlerts.slice(0, 3),
    };
  },

  async getSummary(): Promise<DashboardSummary> {
    if (await useLiveSupabase()) {
      const [profile, settingsRes, zonesRes, camerasRes, alertsRes] = await Promise.all([
        authService.getCurrentProfile(),
        supabase!.from("farm_settings").select("*").limit(1).maybeSingle(),
        supabase!.from("zones").select("*").order("code"),
        supabase!.from("cameras").select("id, status"),
        supabase!.from("alerts").select("*").order("detected_at", { ascending: false }).limit(20),
      ]);

      const firstError =
        settingsRes.error ?? zonesRes.error ?? camerasRes.error ?? alertsRes.error;
      if (firstError) throw firstError;

      const zones = (zonesRes.data ?? []) as Zone[];
      const alerts = (alertsRes.data ?? []) as AlertItem[];
      const cameras = camerasRes.data ?? [];

      return {
        farmerName: profile?.full_name ?? "Rajan Farmer",
        systemOnline: settingsRes.data?.system_online ?? true,
        activeAlertsCount: alerts.filter((a) => a.status === "active").length,
        warningZonesCount: zones.filter((z) => z.status === "WARNING" || z.status === "RED").length,
        onlineCamerasCount: cameras.filter((c) => c.status === "Online").length,
        zones,
        recentDetections: alerts.slice(0, 3),
      };
    }

    return this.getDemoSummary();
  },
};

// ============================================================================
// ALERTS SERVICE
// ============================================================================
export const alertsService = {
  getDemoList(): AlertItem[] {
    return [...demoAlerts];
  },

  async list(): Promise<AlertItem[]> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("alerts")
        .select("*")
        .order("detected_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as AlertItem[];
    }
    return [...demoAlerts];
  },

  async updateStatus(id: string, status: AlertStatus): Promise<AlertItem> {
    if (await useLiveSupabase()) {
      const { data: userRes } = await supabase!.auth.getUser();
      const { data, error } = await supabase!
        .from("alerts")
        .update({
          status,
          acknowledged_at: status === "active" ? null : new Date().toISOString(),
          acknowledged_by: status === "active" ? null : userRes.user?.id ?? null,
        })
        .eq("id", id)
        .select()
        .single();
      if (error) throw error;
      return data as AlertItem;
    }

    demoAlerts = demoAlerts.map((a) =>
      a.id === id
        ? { ...a, status, acknowledged_at: status === "active" ? null : new Date().toISOString() }
        : a,
    );
    recomputeDemoZones();
    const updated = demoAlerts.find((a) => a.id === id);
    if (!updated) throw new Error("Alert not found");
    return updated;
  },

  async createTestAlert(input?: {
    animal?: string;
    icon?: string;
    count?: number;
    severity?: "Critical" | "Warning";
    zone_name?: string;
    location?: string;
    source?: "camera_ai" | "geofence" | "manual";
  }): Promise<AlertItem> {
    const payload = {
      animal: input?.animal ?? "Elephant",
      icon: input?.icon ?? "🐘",
      count: input?.count ?? 2,
      severity: input?.severity ?? ("Critical" as const),
      zone_name: input?.zone_name ?? "Zone A",
      location: input?.location ?? "East Fence",
      source: input?.source ?? ("manual" as const),
      status: "active" as const,
    };

    if (await useLiveSupabase()) {
      const { data: zoneRow } = await supabase!
        .from("zones")
        .select("id")
        .eq("code", payload.zone_name)
        .maybeSingle();

      const { data, error } = await supabase!
        .from("alerts")
        .insert({
          ...payload,
          zone_id: zoneRow?.id ?? null,
        })
        .select()
        .single();
      if (error) throw error;
      return data as AlertItem;
    }

    const created: AlertItem = {
      id: `alert-${Date.now()}`,
      ...payload,
      zone_id: demoZones.find((z) => z.code === payload.zone_name)?.id ?? null,
      camera_id: null,
      notes: null,
      detected_at: new Date().toISOString(),
      acknowledged_at: null,
    };
    demoAlerts = [created, ...demoAlerts];
    recomputeDemoZones();
    return created;
  },

  subscribe(onChange: () => void): () => void {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return () => {};
    const channel = client
      .channel("vanmitra-alerts")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "alerts" },
        () => onChange(),
      )
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  },
};

// ============================================================================
// CAMERAS & PTZ CONTROL SERVICE
// ============================================================================
export const camerasService = {
  getDemoList(): Camera[] {
    return [...demoCameras];
  },

  async list(): Promise<Camera[]> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("cameras")
        .select("*")
        .order("camera_code");
      if (error) throw error;
      return (data ?? []) as Camera[];
    }
    return [...demoCameras];
  },

  async control(
    cameraId: string,
    payload: {
      is_streaming?: boolean;
      angle?: number;
      tilt?: number;
      zoom?: number;
      mode?: string;
      preset_zone?: string;
    },
  ): Promise<Camera> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!.functions.invoke("camera-control", {
        body: { camera_id: cameraId, ...payload },
      });
      if (!error && data?.camera) {
        return data.camera as Camera;
      }

      // Fallback to direct table update if Edge Function isn't deployed yet
      const patch: Record<string, unknown> = { ...payload };
      delete patch.preset_zone;
      if (payload.preset_zone) {
        const { data: zoneRow } = await supabase!
          .from("zones")
          .select("code, preset_angle, preset_tilt, preset_zoom")
          .eq("code", payload.preset_zone)
          .maybeSingle();
        const zone = zoneRow ?? demoZones.find((z) => z.code === payload.preset_zone);
        if (zone) {
          patch.angle = zone.preset_angle;
          patch.tilt = zone.preset_tilt;
          patch.zoom = zone.preset_zoom;
          patch.mode = zone.code;
        }
      }
      const { data: updated, error: dbErr } = await supabase!
        .from("cameras")
        .update(patch)
        .eq("id", cameraId)
        .select()
        .single();
      if (dbErr) throw dbErr;
      return updated as Camera;
    }

    demoCameras = demoCameras.map((cam) => {
      if (cam.id !== cameraId) return cam;
      let next = { ...cam };
      if (typeof payload.is_streaming === "boolean") next.is_streaming = payload.is_streaming;
      if (typeof payload.angle === "number") next.angle = Math.min(360, Math.max(0, payload.angle));
      if (typeof payload.tilt === "number") next.tilt = Math.min(90, Math.max(-90, payload.tilt));
      if (typeof payload.zoom === "number") next.zoom = Math.min(20, Math.max(1, payload.zoom));
      if (payload.mode) next.mode = payload.mode;
      if (payload.preset_zone) {
        const zone = demoZones.find((z) => z.code === payload.preset_zone);
        if (zone) {
          next.angle = zone.preset_angle;
          next.tilt = zone.preset_tilt;
          next.zoom = zone.preset_zoom;
          next.mode = zone.code;
        }
      }
      return next;
    });
    const updated = demoCameras.find((c) => c.id === cameraId);
    if (!updated) throw new Error("Camera not found");
    return updated;
  },
};

// ============================================================================
// GEOFENCE & ANIMALS SERVICE
// ============================================================================
export const geofenceService = {
  async listAnimals(): Promise<Animal[]> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("animals")
        .select("*")
        .order("name");
      if (error) throw error;
      return (data ?? []) as Animal[];
    }
    return [...demoAnimals];
  },

  async listZones(): Promise<Zone[]> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("zones")
        .select("*")
        .order("code");
      if (error) throw error;
      return (data ?? []) as Zone[];
    }
    recomputeDemoZones();
    return [...demoZones];
  },

  async recomputeStatuses(settingsInput?: FarmSettings): Promise<Animal[]> {
    const settings = settingsInput ?? (await settingsService.get());
    const animals = await this.listAnimals();
    const radius = settings.geofence_radius_meters;
    const buffer = settings.warning_buffer_meters;

    const classify = (lat: number, lng: number): Animal["status"] => {
      const distMeters =
        haversineKm(
          settings.geofence_center_lat,
          settings.geofence_center_lng,
          lat,
          lng,
        ) * 1000;
      if (distMeters > radius) return "outside";
      if (distMeters >= Math.max(0, radius - buffer)) return "warning";
      return "safe";
    };

    if (await useLiveSupabase()) {
      const updated = await Promise.all(
        animals.map(async (animal) => {
          const nextStatus = classify(animal.latitude, animal.longitude);
          if (nextStatus === animal.status) return animal;
          const { data, error } = await supabase!
            .from("animals")
            .update({ status: nextStatus })
            .eq("id", animal.id)
            .select()
            .single();
          if (error) throw error;
          return data as Animal;
        }),
      );
      return updated;
    }

    for (const animal of demoAnimals) {
      animal.status = classify(animal.latitude, animal.longitude);
    }
    return [...demoAnimals];
  },

  async simulateAnimalBreachOrReturn(animalId: string): Promise<Animal> {
    const animals = await this.listAnimals();
    const target = animals.find((a) => a.id === animalId);
    if (!target) throw new Error("Animal not found");

    const settings = await settingsService.get();
    const movingOutside = target.status !== "outside";
    // Offset ~0.008 deg (~850m) outside or right back near center
    const nextLat = movingOutside
      ? settings.geofence_center_lat + 0.0065
      : settings.geofence_center_lat + 0.0004;
    const nextLng = movingOutside
      ? settings.geofence_center_lng + 0.0065
      : settings.geofence_center_lng + 0.0004;
    const nextStatus: Animal["status"] = movingOutside ? "outside" : "safe";
    const nowIso = new Date().toISOString();

    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("animals")
        .update({
          latitude: nextLat,
          longitude: nextLng,
          status: nextStatus,
          gps_online: true,
          last_seen_at: nowIso,
        })
        .eq("id", target.id)
        .select()
        .single();
      if (error) throw error;

      if (movingOutside) {
        await alertsService.createTestAlert({
          animal: target.species || target.name,
          icon: target.icon || "🐾",
          count: 1,
          severity: "Critical",
          zone_name: "Zone A",
          location: `${target.name} crossed GeoFence`,
          source: "geofence",
        });
      }
      return data as Animal;
    }

    target.latitude = nextLat;
    target.longitude = nextLng;
    target.status = nextStatus;
    target.last_seen_at = nowIso;
    if (movingOutside) {
      await alertsService.createTestAlert({
        animal: target.species || target.name,
        icon: target.icon || "🐾",
        count: 1,
        severity: "Critical",
        zone_name: "Zone A",
        location: `${target.name} crossed GeoFence`,
        source: "geofence",
      });
    }
    return { ...target };
  },

  subscribeAnimals(onChange: () => void): () => void {
    const client = supabase;
    if (!isSupabaseConfigured || !client) return () => {};
    const channel = client
      .channel("vanmitra-animals")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "animals" },
        () => onChange(),
      )
      .subscribe();
    return () => {
      client.removeChannel(channel);
    };
  },
};

// ============================================================================
// REPORTS SERVICE
// ============================================================================
export const reportsService = {
  async getSummary(): Promise<ReportSummary> {
    const alerts = await alertsService.list();
    const animalMap = new Map<string, { icon: string; count: number }>();
    const zoneMap = new Map<string, number>();

    for (const alert of alerts) {
      const prevAnimal = animalMap.get(alert.animal) ?? { icon: alert.icon, count: 0 };
      animalMap.set(alert.animal, { icon: alert.icon, count: prevAnimal.count + alert.count });
      zoneMap.set(alert.zone_name, (zoneMap.get(alert.zone_name) ?? 0) + 1);
    }

    return {
      totalAlerts: alerts.length,
      criticalCount: alerts.filter((a) => a.severity === "Critical").length,
      warningCount: alerts.filter((a) => a.severity === "Warning").length,
      resolvedCount: alerts.filter((a) => a.status === "resolved").length,
      byAnimal: Array.from(animalMap.entries())
        .map(([animal, info]) => ({ animal, icon: info.icon, count: info.count }))
        .sort((a, b) => b.count - a.count),
      byZone: Array.from(zoneMap.entries())
        .map(([zone, count]) => ({ zone, count }))
        .sort((a, b) => a.zone.localeCompare(b.zone)),
    };
  },
};

// ============================================================================
// SETTINGS SERVICE
// ============================================================================
export const settingsService = {
  async get(): Promise<FarmSettings> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("farm_settings")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (data) return data as FarmSettings;
      return { ...demoSettings };
    }
    return { ...demoSettings };
  },

  async update(patch: Partial<Omit<FarmSettings, "id">>): Promise<FarmSettings> {
    if (await useLiveSupabase()) {
      const { data: existing, error: fetchErr } = await supabase!
        .from("farm_settings")
        .select("*")
        .limit(1)
        .maybeSingle();
      if (fetchErr) throw fetchErr;
      if (!existing) {
        throw new Error("No farm_settings row found in database. Run supabase/seed.sql first.");
      }
      const { data, error } = await supabase!
        .from("farm_settings")
        .update(patch)
        .eq("id", existing.id)
        .select()
        .single();
      if (error) {
        // If geofence_polygon column migration hasn't been applied yet, retry without it
        if (
          patch.geofence_polygon !== undefined &&
          error.message.toLowerCase().includes("geofence_polygon")
        ) {
          const { geofence_polygon: _ignored, ...restPatch } = patch;
          const retry = await supabase!
            .from("farm_settings")
            .update(restPatch)
            .eq("id", existing.id)
            .select()
            .single();
          if (retry.error) throw retry.error;
          return retry.data as FarmSettings;
        }
        throw error;
      }
      const updated = data as FarmSettings;
      if (
        patch.geofence_center_lat !== undefined ||
        patch.geofence_center_lng !== undefined ||
        patch.geofence_radius_meters !== undefined ||
        patch.warning_buffer_meters !== undefined
      ) {
        await geofenceService.recomputeStatuses(updated).catch(() => null);
      }
      return updated;
    }
    demoSettings = { ...demoSettings, ...patch };
    if (
      patch.geofence_center_lat !== undefined ||
      patch.geofence_center_lng !== undefined ||
      patch.geofence_radius_meters !== undefined ||
      patch.warning_buffer_meters !== undefined
    ) {
      await geofenceService.recomputeStatuses(demoSettings);
    }
    return { ...demoSettings };
  },
};

// ============================================================================
// USERS / TEAM SERVICE
// ============================================================================
export const usersService = {
  async list(): Promise<Profile[]> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("profiles")
        .select("*")
        .order("full_name");
      if (error) throw error;
      return (data ?? []) as Profile[];
    }
    return [...demoProfiles];
  },

  async updateRole(userId: string, role: UserRole): Promise<Profile> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("profiles")
        .update({ role })
        .eq("id", userId)
        .select()
        .single();
      if (error) throw error;
      return data as Profile;
    }
    demoProfiles = demoProfiles.map((u) => (u.id === userId ? { ...u, role } : u));
    const updated = demoProfiles.find((u) => u.id === userId);
    if (!updated) throw new Error("User not found");
    return updated;
  },

  async toggleActive(userId: string, isActive: boolean): Promise<Profile> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("profiles")
        .update({ is_active: isActive })
        .eq("id", userId)
        .select()
        .single();
      if (error) throw error;
      return data as Profile;
    }
    demoProfiles = demoProfiles.map((u) =>
      u.id === userId ? { ...u, is_active: isActive } : u,
    );
    const updated = demoProfiles.find((u) => u.id === userId);
    if (!updated) throw new Error("User not found");
    return updated;
  },
};

// ============================================================================
// EMERGENCY AID LOGS SERVICE
// ============================================================================
let demoEmergencyLogs: EmergencyLog[] = [];

export const emergencyService = {
  async list(): Promise<EmergencyLog[]> {
    if (await useLiveSupabase()) {
      const { data, error } = await supabase!
        .from("emergency_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(10);
      if (!error && data) return data as EmergencyLog[];
    }
    return [...demoEmergencyLogs];
  },

  async create(payload: {
    injury_type: string;
    severity: "Low" | "Moderate" | "Critical";
    latitude: number | null;
    longitude: number | null;
    location_name: string | null;
    nearest_hospital: string | null;
  }): Promise<EmergencyLog> {
    if (await useLiveSupabase()) {
      const { data: userRes } = await supabase!.auth.getUser();
      const { data, error } = await supabase!
        .from("emergency_logs")
        .insert({
          ...payload,
          user_id: userRes.user?.id ?? null,
          status: "open",
        })
        .select()
        .single();
      if (!error && data) return data as EmergencyLog;
    }

    const log: EmergencyLog = {
      id: `emg-${Date.now()}`,
      user_id: null,
      ...payload,
      status: "open",
      created_at: new Date().toISOString(),
    };
    demoEmergencyLogs = [log, ...demoEmergencyLogs];
    return log;
  },
};
