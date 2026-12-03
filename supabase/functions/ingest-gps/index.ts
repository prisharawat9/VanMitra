import {
  corsHeaders,
  createServiceClient,
  jsonResponse,
  verifyDeviceSecret,
} from "../_shared/http.ts";

function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  if (!verifyDeviceSecret(req)) {
    return jsonResponse({ error: "Unauthorized device" }, 401);
  }

  try {
    const body = await req.json();
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);
    const collarId = body.collar_id ? String(body.collar_id).trim() : null;
    const animalId = body.animal_id ? String(body.animal_id).trim() : null;

    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      return jsonResponse({ error: "Valid latitude and longitude required" }, 400);
    }

    if (!collarId && !animalId) {
      return jsonResponse({ error: "collar_id or animal_id is required" }, 400);
    }

    const supabase = createServiceClient();

    const animalQuery = supabase.from("animals").select("*");
    const { data: animal, error: animalErr } = collarId
      ? await animalQuery.eq("collar_id", collarId).maybeSingle()
      : await animalQuery.eq("id", animalId).maybeSingle();

    if (animalErr || !animal) {
      return jsonResponse({ error: "Animal collar not found" }, 404);
    }

    const { data: settings } = await supabase
      .from("farm_settings")
      .select("geofence_center_lat, geofence_center_lng, geofence_radius_meters, warning_buffer_meters")
      .limit(1)
      .single();

    const centerLat = settings?.geofence_center_lat ?? 23.412;
    const centerLng = settings?.geofence_center_lng ?? 85.44;
    const radius = settings?.geofence_radius_meters ?? 500;
    const buffer = settings?.warning_buffer_meters ?? 100;

    const distance = haversineMeters(centerLat, centerLng, latitude, longitude);

    let newStatus: "safe" | "warning" | "outside" = "safe";
    if (distance > radius) {
      newStatus = "outside";
    } else if (distance >= Math.max(0, radius - buffer)) {
      newStatus = "warning";
    }

    const previousStatus = animal.status;
    const nowIso = new Date().toISOString();

    const { data: updatedAnimal, error: updateErr } = await supabase
      .from("animals")
      .update({
        latitude,
        longitude,
        status: newStatus,
        gps_online: true,
        last_seen_at: nowIso,
      })
      .eq("id", animal.id)
      .select()
      .single();

    if (updateErr) {
      return jsonResponse({ error: updateErr.message }, 400);
    }

    await supabase.from("animal_location_logs").insert({
      animal_id: animal.id,
      latitude,
      longitude,
      distance_from_center_m: Math.round(distance * 100) / 100,
      status: newStatus,
      recorded_at: nowIso,
    });

    // Trigger a Critical alert when an animal crosses outside the geofence
    if (newStatus === "outside" && previousStatus !== "outside") {
      await supabase.from("alerts").insert({
        animal: animal.species ?? animal.name,
        icon: animal.icon ?? "🐾",
        count: 1,
        severity: "Critical",
        zone_name: "Zone A",
        location: `${animal.name} crossed GeoFence`,
        source: "geofence",
        status: "active",
      });
    }

    return jsonResponse({
      animal: updatedAnimal,
      distance_from_center_m: Math.round(distance * 100) / 100,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Invalid request" },
      400,
    );
  }
});
