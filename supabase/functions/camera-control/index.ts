import {
  corsHeaders,
  createUserClient,
  jsonResponse,
} from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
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

    const body = await req.json();
    const cameraId = String(body.camera_id ?? "").trim();
    if (!cameraId) {
      return jsonResponse({ error: "camera_id is required" }, 400);
    }

    const patch: Record<string, unknown> = {};

    if (typeof body.is_streaming === "boolean") {
      patch.is_streaming = body.is_streaming;
    }
    if (typeof body.angle === "number") {
      patch.angle = Math.min(360, Math.max(0, Math.round(body.angle)));
    }
    if (typeof body.tilt === "number") {
      patch.tilt = Math.min(90, Math.max(-90, Math.round(body.tilt)));
    }
    if (typeof body.zoom === "number") {
      patch.zoom = Math.min(20, Math.max(1, Math.round(body.zoom)));
    }
    if (typeof body.mode === "string" && body.mode.trim()) {
      patch.mode = body.mode.trim();
    }

    // If preset_zone is passed (e.g. 'Zone A'), load its saved PTZ coordinates
    if (typeof body.preset_zone === "string" && body.preset_zone.trim()) {
      const { data: zone } = await supabase
        .from("zones")
        .select("code, preset_angle, preset_tilt, preset_zoom")
        .eq("code", body.preset_zone.trim())
        .maybeSingle();

      if (zone) {
        patch.angle = zone.preset_angle;
        patch.tilt = zone.preset_tilt;
        patch.zoom = zone.preset_zoom;
        patch.mode = zone.code;
      }
    }

    if (Object.keys(patch).length === 0) {
      return jsonResponse({ error: "No PTZ control fields provided" }, 400);
    }

    const { data: camera, error: updateErr } = await supabase
      .from("cameras")
      .update(patch)
      .eq("id", cameraId)
      .select()
      .single();

    if (updateErr) {
      return jsonResponse({ error: updateErr.message }, 400);
    }

    return jsonResponse({ camera });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : "Invalid request" },
      400,
    );
  }
});
