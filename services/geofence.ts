import type { GeoCoordinate } from "./types";

export interface IndiaFarmRegion {
  id: string;
  name: string;
  state: string;
  latitude: number;
  longitude: number;
  zoom: number;
}

export interface MovingFarmAnimal {
  id: string;
  name: string;
  species: string;
  icon: string;
  latitude: number;
  longitude: number;
  dLat: number;
  dLng: number;
  inside: boolean;
}

export const INDIA_CENTER = {
  latitude: 22.5937,
  longitude: 78.9629,
  zoom: 5,
};

export const INDIA_FARM_REGIONS: IndiaFarmRegion[] = [
  { id: "india", name: "All India", state: "Country View", latitude: 22.5937, longitude: 78.9629, zoom: 5 },
  { id: "jharkhand", name: "Ranchi Farm", state: "Jharkhand", latitude: 23.412, longitude: 85.44, zoom: 16 },
  { id: "maharashtra", name: "Nashik Vineyard", state: "Maharashtra", latitude: 19.9975, longitude: 73.7898, zoom: 16 },
  { id: "punjab", name: "Ludhiana Fields", state: "Punjab", latitude: 30.901, longitude: 75.8573, zoom: 16 },
  { id: "karnataka", name: "Mysuru Dairy", state: "Karnataka", latitude: 12.2958, longitude: 76.6394, zoom: 16 },
  { id: "mp", name: "Bhopal Agro", state: "Madhya Pradesh", latitude: 23.2599, longitude: 77.4126, zoom: 16 },
  { id: "gujarat", name: "Anand Pasture", state: "Gujarat", latitude: 22.5645, longitude: 72.9289, zoom: 16 },
  { id: "up", name: "Lucknow Farm", state: "Uttar Pradesh", latitude: 26.8467, longitude: 80.9462, zoom: 16 },
];

/**
 * Ray-casting Point-in-Polygon algorithm.
 * Returns true if (lat, lng) lies inside the outlined polygon.
 */
export function isPointInPolygon(
  lat: number,
  lng: number,
  polygon: GeoCoordinate[],
): boolean {
  if (polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].latitude;
    const yi = polygon[i].longitude;
    const xj = polygon[j].latitude;
    const yj = polygon[j].longitude;

    const intersect =
      yi > lng !== yj > lng &&
      lat < ((xj - xi) * (lng - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function computePolygonCentroid(polygon: GeoCoordinate[]): GeoCoordinate | null {
  if (polygon.length === 0) return null;
  let sumLat = 0;
  let sumLng = 0;
  for (const pt of polygon) {
    sumLat += pt.latitude;
    sumLng += pt.longitude;
  }
  return {
    latitude: sumLat / polygon.length,
    longitude: sumLng / polygon.length,
  };
}

/**
 * Estimates enclosed polygon area in hectares (~10,000 m²).
 */
export function computePolygonAreaHectares(polygon: GeoCoordinate[]): number {
  if (polygon.length < 3) return 0;
  const centroid = computePolygonCentroid(polygon);
  if (!centroid) return 0;
  const metersPerDegLat = 111_132;
  const metersPerDegLng =
    111_320 * Math.cos((centroid.latitude * Math.PI) / 180);

  let area2 = 0;
  for (let i = 0; i < polygon.length; i++) {
    const p1 = polygon[i];
    const p2 = polygon[(i + 1) % polygon.length];
    const x1 = (p1.longitude - centroid.longitude) * metersPerDegLng;
    const y1 = (p1.latitude - centroid.latitude) * metersPerDegLat;
    const x2 = (p2.longitude - centroid.longitude) * metersPerDegLng;
    const y2 = (p2.latitude - centroid.latitude) * metersPerDegLat;
    area2 += x1 * y2 - x2 * y1;
  }
  return Math.round((Math.abs(area2) / 2 / 10_000) * 100) / 100;
}

/**
 * Creates a realistic 4-corner sample farm field polygon (~350m x 280m) around a coordinate.
 */
export function createSampleFieldPolygon(
  centerLat: number,
  centerLng: number,
): GeoCoordinate[] {
  const dLat = 0.0014;
  const dLng = 0.0018;
  return [
    { latitude: centerLat + dLat, longitude: centerLng - dLng },
    { latitude: centerLat + dLat * 0.85, longitude: centerLng + dLng },
    { latitude: centerLat - dLat, longitude: centerLng + dLng * 0.9 },
    { latitude: centerLat - dLat * 0.9, longitude: centerLng - dLng * 1.05 },
  ];
}

const SAMPLE_HERD = [
  { id: "cow-1", name: "Cow 1", species: "Cow", icon: "🐄" },
  { id: "cow-2", name: "Cow 2", species: "Cow", icon: "🐄" },
  { id: "goat-1", name: "Goat 1", species: "Goat", icon: "🐐" },
  { id: "goat-2", name: "Goat 2", species: "Goat", icon: "🐐" },
  { id: "buf-1", name: "Buffalo 1", species: "Buffalo", icon: "🐃" },
  { id: "shp-1", name: "Sheep 1", species: "Sheep", icon: "🐑" },
];

export function spawnMovingAnimalsAround(
  centerLat: number,
  centerLng: number,
  polygon: GeoCoordinate[],
): MovingFarmAnimal[] {
  // Spawn 4 inside/near center and 2 wandering near/outside boundary for live demo
  const offsets = [
    { lat: 0.0003, lng: -0.0004, dLat: 0.00018, dLng: 0.00014 },
    { lat: -0.0004, lng: 0.0005, dLat: -0.00016, dLng: 0.00019 },
    { lat: 0.0005, lng: 0.0006, dLat: 0.00021, dLng: -0.00015 },
    { lat: -0.0003, lng: -0.0007, dLat: -0.00015, dLng: -0.00018 },
    { lat: 0.0019, lng: 0.0021, dLat: -0.00018, dLng: -0.00016 }, // starts outside
    { lat: -0.0017, lng: -0.0019, dLat: 0.00019, dLng: 0.00017 }, // starts outside
  ];

  return SAMPLE_HERD.map((base, idx) => {
    const off = offsets[idx];
    const latitude = centerLat + off.lat;
    const longitude = centerLng + off.lng;
    return {
      ...base,
      latitude,
      longitude,
      dLat: off.dLat,
      dLng: off.dLng,
      inside: isPointInPolygon(latitude, longitude, polygon),
    };
  });
}

export function stepMovingAnimals(
  animals: MovingFarmAnimal[],
  centerLat: number,
  centerLng: number,
  polygon: GeoCoordinate[],
): MovingFarmAnimal[] {
  const maxSpanLat = 0.0028;
  const maxSpanLng = 0.0034;

  return animals.map((a) => {
    // Gentle random drift combined with velocity vector
    let dLat = a.dLat + (Math.random() - 0.5) * 0.00012;
    let dLng = a.dLng + (Math.random() - 0.5) * 0.00014;

    // Clamp speed
    dLat = Math.max(-0.00028, Math.min(0.00028, dLat));
    dLng = Math.max(-0.00032, Math.min(0.00032, dLng));

    let nextLat = a.latitude + dLat;
    let nextLng = a.longitude + dLng;

    // Bounce gently back if too far from farm center
    if (Math.abs(nextLat - centerLat) > maxSpanLat) {
      dLat = -dLat;
      nextLat = a.latitude + dLat;
    }
    if (Math.abs(nextLng - centerLng) > maxSpanLng) {
      dLng = -dLng;
      nextLng = a.longitude + dLng;
    }

    return {
      ...a,
      latitude: nextLat,
      longitude: nextLng,
      dLat,
      dLng,
      inside: isPointInPolygon(nextLat, nextLng, polygon),
    };
  });
}
