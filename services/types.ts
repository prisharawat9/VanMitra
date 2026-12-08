export type UserRole = "admin" | "farmer" | "guard" | "viewer";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  phone: string | null;
  is_active: boolean;
  created_at?: string;
}

export type ZoneStatus = "CLEAR" | "WARNING" | "RED";

export interface Zone {
  id: string;
  code: string;
  name: string;
  status: ZoneStatus;
  preset_angle: number;
  preset_tilt: number;
  preset_zoom: number;
  latitude: number | null;
  longitude: number | null;
  radius_meters: number;
}

export type CameraStatus = "Online" | "Offline";

export interface Camera {
  id: string;
  camera_code: string;
  name: string;
  zone_id: string | null;
  zone_name: string;
  location: string;
  status: CameraStatus;
  is_streaming: boolean;
  stream_url: string | null;
  angle: number;
  tilt: number;
  zoom: number;
  mode: string;
  last_animal: string;
  last_detection_at: string | null;
}

export type AlertSeverity = "Critical" | "Warning";
export type AlertStatus = "active" | "acknowledged" | "resolved";

export interface AlertItem {
  id: string;
  animal: string;
  icon: string;
  count: number;
  severity: AlertSeverity;
  zone_id: string | null;
  zone_name: string;
  location: string;
  camera_id: string | null;
  source: "camera_ai" | "geofence" | "manual";
  status: AlertStatus;
  notes: string | null;
  detected_at: string;
  acknowledged_at: string | null;
}

export type AnimalGeofenceStatus = "safe" | "warning" | "outside";

export interface Animal {
  id: string;
  name: string;
  species: string;
  icon: string;
  collar_id: string | null;
  gps_online: boolean;
  latitude: number;
  longitude: number;
  status: AnimalGeofenceStatus;
  last_seen_at: string;
}

export interface GeoCoordinate {
  latitude: number;
  longitude: number;
}

export interface FarmSettings {
  id: string;
  farm_name: string;
  system_online: boolean;
  geofence_center_lat: number;
  geofence_center_lng: number;
  geofence_radius_meters: number;
  warning_buffer_meters: number;
  geofence_polygon?: GeoCoordinate[] | null;
  push_alerts_enabled: boolean;
  sms_alerts_enabled: boolean;
  critical_siren_enabled: boolean;
  auto_scan_interval_sec: number;
}

export interface DashboardSummary {
  farmerName: string;
  systemOnline: boolean;
  activeAlertsCount: number;
  warningZonesCount: number;
  onlineCamerasCount: number;
  zones: Zone[];
  recentDetections: AlertItem[];
}

export interface ReportSummary {
  totalAlerts: number;
  criticalCount: number;
  warningCount: number;
  resolvedCount: number;
  byAnimal: { animal: string; icon: string; count: number }[];
  byZone: { zone: string; count: number }[];
}

export interface EmergencyLog {
  id: string;
  user_id: string | null;
  injury_type: string;
  severity: "Low" | "Moderate" | "Critical";
  latitude: number | null;
  longitude: number | null;
  location_name: string | null;
  nearest_hospital: string | null;
  status: "open" | "dispatched" | "resolved";
  created_at: string;
}
