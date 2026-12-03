import * as Location from "expo-location";
import { Linking, Platform } from "react-native";

export interface GeoPoint {
  latitude: number;
  longitude: number;
  label: string;
  isFallback: boolean;
}

export interface NearbyPlace {
  id: string;
  name: string;
  category: "hospital" | "bank" | "atm";
  latitude: number;
  longitude: number;
  distanceKm: number;
  etaMinutes: number;
  address?: string;
}

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

/**
 * Computes shortest geographic distance between two coordinates using the Haversine formula.
 */
export function haversineKm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function estimateTravelMinutes(distanceKm: number): number {
  // Conservative rural/semi-urban average speed (~30 km/h)
  return Math.max(2, Math.round((distanceKm / 30) * 60));
}

export async function getCurrentLocationWithLabel(
  fallbackLat = 23.412,
  fallbackLng = 85.44,
): Promise<GeoPoint> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      return {
        latitude: fallbackLat,
        longitude: fallbackLng,
        label: "Farm Base Coordinates (Location permission denied)",
        isFallback: true,
      };
    }

    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const { latitude, longitude } = pos.coords;

    let label = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    try {
      const places = await Location.reverseGeocodeAsync({ latitude, longitude });
      if (places.length > 0) {
        const p = places[0];
        const parts = [p.name, p.district ?? p.subregion, p.city ?? p.region].filter(
          Boolean,
        );
        if (parts.length > 0) {
          label = parts.slice(0, 3).join(", ");
        }
      }
    } catch {
      // Reverse geocoding can fail offline; coordinate label remains valid
    }

    return { latitude, longitude, label, isFallback: false };
  } catch {
    return {
      latitude: fallbackLat,
      longitude: fallbackLng,
      label: "Farm Base Coordinates",
      isFallback: true,
    };
  }
}

interface OverpassElement {
  id: number;
  type: string;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/**
 * Fetches nearby amenities dynamically from OpenStreetMap Overpass API,
 * computes Haversine distances & travel ETAs, and returns results sorted nearest-first.
 */
export async function fetchNearbyPlacesFromOSM(params: {
  latitude: number;
  longitude: number;
  radiusKm: number;
  amenities: ("hospital" | "bank" | "atm")[];
}): Promise<NearbyPlace[]> {
  const radiusMeters = Math.round(params.radiusKm * 1000);
  const amenityRegex = params.amenities.join("|");

  const query = `
    [out:json][timeout:15];
    (
      node["amenity"~"^(${amenityRegex})$"](around:${radiusMeters},${params.latitude},${params.longitude});
      way["amenity"~"^(${amenityRegex})$"](around:${radiusMeters},${params.latitude},${params.longitude});
    );
    out center 35;
  `.trim();

  let json: { elements?: OverpassElement[] } | null = null;
  let lastError: Error | null = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
          "User-Agent": "VanMitra-App/1.0",
        },
        body: `data=${encodeURIComponent(query)}`,
      });
      if (!response.ok) {
        lastError = new Error(`Overpass returned HTTP ${response.status}`);
        continue;
      }
      const text = await response.text();
      if (!text.trim().startsWith("{")) {
        lastError = new Error("Overpass returned non-JSON response");
        continue;
      }
      json = JSON.parse(text) as { elements?: OverpassElement[] };
      break;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error("Overpass request failed");
    }
  }

  if (!json) {
    throw lastError ?? new Error("Unable to reach OpenStreetMap Overpass API");
  }

  const seen = new Set<string>();
  const places: NearbyPlace[] = [];

  for (const el of json.elements ?? []) {
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (typeof lat !== "number" || typeof lon !== "number") continue;

    const amenity = el.tags?.amenity;
    const category: NearbyPlace["category"] =
      amenity === "bank" ? "bank" : amenity === "atm" ? "atm" : "hospital";

    const fallbackName =
      category === "hospital"
        ? "Medical Center / Clinic"
        : category === "bank"
          ? "Local Bank Branch"
          : "ATM Machine";
    const name = el.tags?.name?.trim() || el.tags?.operator?.trim() || fallbackName;
    const dedupKey = `${category}:${name}:${lat.toFixed(4)}:${lon.toFixed(4)}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    const distanceKm = Math.round(
      haversineKm(params.latitude, params.longitude, lat, lon) * 100,
    ) / 100;

    const address = [el.tags?.["addr:street"], el.tags?.["addr:city"]]
      .filter(Boolean)
      .join(", ");

    places.push({
      id: `${el.type}-${el.id}`,
      name,
      category,
      latitude: lat,
      longitude: lon,
      distanceKm,
      etaMinutes: estimateTravelMinutes(distanceKm),
      address: address || undefined,
    });
  }

  return places.sort((a, b) => a.distanceKm - b.distanceKm);
}

export async function openGoogleMapsDirections(
  destLat: number,
  destLng: number,
  label?: string,
) {
  const query = encodeURIComponent(label ? `${destLat},${destLng} (${label})` : `${destLat},${destLng}`);
  const url =
    Platform.OS === "ios"
      ? `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${query}&travelmode=driving`;

  await Linking.openURL(url);
}

export async function dialEmergencyNumber(number: string) {
  await Linking.openURL(`tel:${number}`);
}
