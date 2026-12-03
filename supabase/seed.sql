-- Van Mitra Smart Farm - Seed Data
-- Mirrors the existing frontend mock datasets (zones, cameras, alerts, animals)

-- 1. Farm Settings
insert into public.farm_settings (
  farm_name,
  system_online,
  geofence_center_lat,
  geofence_center_lng,
  geofence_radius_meters,
  warning_buffer_meters,
  push_alerts_enabled,
  sms_alerts_enabled,
  critical_siren_enabled,
  auto_scan_interval_sec
)
select
  'Van Mitra Farm',
  true,
  23.4120,
  85.4400,
  500,
  100,
  true,
  false,
  true,
  30
where not exists (select 1 from public.farm_settings);

-- 2. Zones (matches Dashboard & Cameras Quick Zones)
insert into public.zones (code, name, status, preset_angle, preset_tilt, preset_zoom, latitude, longitude, radius_meters)
values
  ('Zone A', 'East Fence',      'RED',     45,  10, 1, 23.4125, 85.4425, 250),
  ('Zone B', 'Crop Area',       'CLEAR',   120, 20, 2, 23.4105, 85.4410, 250),
  ('Zone C', 'West Fence',      'CLEAR',   220, 15, 1, 23.4118, 85.4375, 250),
  ('Zone D', 'North Perimeter', 'WARNING', 300, 5,  3, 23.4145, 85.4402, 250)
on conflict (code) do nothing;

-- 3. Cameras (matches data/cameras.ts)
insert into public.cameras (
  camera_code, name, zone_id, zone_name, location, status, is_streaming, angle, tilt, zoom, mode, last_animal, last_detection_at
)
values
  (
    'CAM-01', 'Camera 01',
    (select id from public.zones where code = 'Zone A'), 'Zone A', 'East Fence',
    'Online', true, 45, 10, 1, 'Zone A', 'Elephant', now() - interval '2 minutes'
  ),
  (
    'CAM-02', 'Camera 02',
    (select id from public.zones where code = 'Zone B'), 'Zone B', 'Crop Area',
    'Online', true, 120, 20, 2, 'Zone B', 'Monkey', now() - interval '10 minutes'
  ),
  (
    'CAM-03', 'Camera 03',
    (select id from public.zones where code = 'Zone C'), 'Zone C', 'West Fence',
    'Offline', false, 220, 15, 1, 'Manual', 'None', now() - interval '1 hour'
  ),
  (
    'CAM-04', 'Camera 04',
    (select id from public.zones where code = 'Zone D'), 'Zone D', 'North Road',
    'Online', true, 300, 5, 3, 'Zone D', 'Boar', now() - interval '5 minutes'
  )
on conflict (camera_code) do nothing;

-- 4. Alerts (matches data/alerts.ts)
insert into public.alerts (
  animal, icon, count, severity, zone_id, zone_name, location, camera_id, source, status, detected_at
)
select * from (
  values
    ('Boar',     '🐗', 3, 'Critical', (select id from public.zones where code = 'Zone A'), 'Zone A', 'East Fence',      (select id from public.cameras where camera_code = 'CAM-01'), 'camera_ai', 'active',       now() - interval '2 minutes'),
    ('Monkey',   '🐒', 5, 'Warning',  (select id from public.zones where code = 'Zone D'), 'Zone D', 'North Perimeter', (select id from public.cameras where camera_code = 'CAM-04'), 'camera_ai', 'active',       now() - interval '10 minutes'),
    ('Elephant', '🐘', 1, 'Critical', (select id from public.zones where code = 'Zone B'), 'Zone B', 'South Gate',      (select id from public.cameras where camera_code = 'CAM-02'), 'camera_ai', 'resolved',     now() - interval '42 minutes'),
    ('Dog',      '🐕', 1, 'Warning',  (select id from public.zones where code = 'Zone C'), 'Zone C', 'West Fence',      (select id from public.cameras where camera_code = 'CAM-03'), 'camera_ai', 'acknowledged', now() - interval '1 hour'),
    ('Peacock',  '🦚', 2, 'Warning',  (select id from public.zones where code = 'Zone A'), 'Zone A', 'Inner Field',     (select id from public.cameras where camera_code = 'CAM-01'), 'camera_ai', 'acknowledged', now() - interval '3 hours'),
    ('Elephant', '🐘', 2, 'Warning',  (select id from public.zones where code = 'Zone D'), 'Zone D', 'North Road',      (select id from public.cameras where camera_code = 'CAM-04'), 'camera_ai', 'active',       now() - interval '5 minutes'),
    ('Monkey',   '🐒', 4, 'Critical', (select id from public.zones where code = 'Zone B'), 'Zone B', 'Crop Area',       (select id from public.cameras where camera_code = 'CAM-02'), 'camera_ai', 'resolved',     now() - interval '20 minutes')
) as seed_rows(animal, icon, count, severity, zone_id, zone_name, location, camera_id, source, status, detected_at)
where not exists (select 1 from public.alerts);

-- 5. Animals & GPS Collars (matches data/animals.ts + app/map.tsx)
insert into public.animals (name, species, icon, collar_id, gps_online, latitude, longitude, status, last_seen_at)
values
  ('Cow 1',      'Cow',      '🐄', 'GPS-COW-01', true, 23.4122, 85.4402, 'safe',    now() - interval '1 minute'),
  ('Goat 2',     'Goat',     '🐐', 'GPS-GOT-02', true, 23.4156, 85.4425, 'warning', now() - interval '2 minutes'),
  ('Buffalo 1',  'Buffalo',  '🐃', 'GPS-BUF-01', true, 23.4112, 85.4392, 'safe',    now() - interval '1 minute'),
  ('Elephant 1', 'Elephant', '🐘', 'GPS-ELP-01', true, 23.4180, 85.4465, 'outside', now() - interval '2 minutes')
on conflict (collar_id) do nothing;
