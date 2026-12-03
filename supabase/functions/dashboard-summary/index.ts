import {
  corsHeaders,
  createUserClient,
  jsonResponse,
} from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "GET" && req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const supabase = createUserClient(req);
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }

    const [
      { data: profile },
      { data: settings },
      { data: zones },
      { data: cameras },
      { data: activeAlerts },
      { data: recentAlerts },
      { data: animals },
    ] = await Promise.all([
      supabase.from("profiles").select("full_name, role").eq("id", user.id).maybeSingle(),
      supabase.from("farm_settings").select("*").limit(1).maybeSingle(),
      supabase.from("zones").select("*").order("code"),
      supabase.from("cameras").select("id, status").order("camera_code"),
      supabase.from("alerts").select("id, severity").eq("status", "active"),
      supabase.from("alerts").select("*").order("detected_at", { ascending: false }).limit(5),
      supabase.from("animals").select("id, status, gps_online"),
    ]);

    const warningZonesCount = (zones ?? []).filter(
      (z) => z.status === "WARNING" || z.status === "RED",
    ).length;
    const onlineCamerasCount = (cameras ?? []).filter(
      (c) => c.status === "Online",
    ).length;

    return jsonResponse({
      farmerName: profile?.full_name ?? "Farmer",
      systemOnline: settings?.system_online ?? true,
      activeAlertsCount: (activeAlerts ?? []).length,
      warningZonesCount,
      onlineCamerasCount,
      zones: zones ?? [],
      recentDetections: recentAlerts ?? [],
      geofenceStats: {
        inside: (animals ?? []).filter((a) => a.status === "safe").length,
        nearBoundary: (animals ?? []).filter((a) => a.status === "warning").length,
        outside: (animals ?? []).filter((a) => a.status === "outside").length,
        gpsOnline: (animals ?? []).filter((a) => a.gps_online).length,
      },
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Failed to load summary" },
      500,
    );
  }
});
