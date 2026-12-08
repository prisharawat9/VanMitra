-- Add optional polygon coordinates column to farm_settings for custom outlined fields
alter table public.farm_settings
  add column if not exists geofence_polygon jsonb;
