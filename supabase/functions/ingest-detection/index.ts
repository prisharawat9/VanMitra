import {
  corsHeaders,
  createServiceClient,
  jsonResponse,
  verifyDeviceSecret,
} from "../_shared/http.ts";

const ANIMAL_ICONS: Record<string, string> = {
  boar: "🐗",
  monkey: "🐒",
  elephant: "🐘",
  dog: "🐕",
  peacock: "🦚",
  cow: "🐄",
  goat: "🐐",
  buffalo: "🐃",
};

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
    const animal = String(body.animal ?? "").trim();
    const count = Math.max(1, Number(body.count ?? 1));
    const severity = body.severity === "Critical" ? "Critical" : "Warning";
    const cameraCode = body.camera_code ? String(body.camera_code).trim() : null;
    const zoneNameInput = body.zone_name ? String(body.zone_name).trim() : null;
    const locationInput = body.location ? String(body.location).trim() : null;

    if (!animal) {
      return jsonResponse({ error: "Field 'animal' is required" }, 400);
    }

    const supabase = createServiceClient();

    let camera: {
      id: string;
      zone_id: string | null;
      zone_name: string;
      location: string;
    } | null = null;

    if (cameraCode) {
      const { data: camData } = await supabase
        .from("cameras")
        .select("id, zone_id, zone_name, location")
        .eq("camera_code", cameraCode)
        .maybeSingle();
      camera = camData;
    }

    const zoneName = zoneNameInput ?? camera?.zone_name ?? "Zone A";
    const location = locationInput ?? camera?.location ?? "Perimeter";

    let zoneId = camera?.zone_id ?? null;
    if (!zoneId) {
      const { data: zoneData } = await supabase
        .from("zones")
        .select("id")
        .eq("code", zoneName)
        .maybeSingle();
      zoneId = zoneData?.id ?? null;
    }

    const icon =
      body.icon ?? ANIMAL_ICONS[animal.toLowerCase()] ?? "🐾";

    const { data: alert, error: alertErr } = await supabase
      .from("alerts")
      .insert({
        animal,
        icon,
        count,
        severity,
        zone_id: zoneId,
        zone_name: zoneName,
        location,
        camera_id: camera?.id ?? null,
        source: "camera_ai",
        status: "active",
      })
      .select()
      .single();

    if (alertErr) {
      return jsonResponse({ error: alertErr.message }, 400);
    }

    if (camera?.id) {
      await supabase
        .from("cameras")
        .update({
          last_animal: animal,
          last_detection_at: new Date().toISOString(),
          status: "Online",
        })
        .eq("id", camera.id);
    }

    return jsonResponse({ alert }, 201);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Invalid request" },
      400,
    );
  }
});
