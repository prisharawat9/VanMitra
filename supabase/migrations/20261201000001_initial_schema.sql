-- Van Mitra Smart Farm - Initial Supabase Schema
-- Covers: Profiles/Users, Farm Settings, Zones, Cameras, Alerts, Animals & GPS Telemetry

create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. PROFILES (extends auth.users)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default 'Farmer',
  role text not null default 'farmer' check (role in ('admin', 'farmer', 'guard', 'viewer')),
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Auto-create profile when a new auth user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(coalesce(new.email, 'farmer'), '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'role', 'farmer')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. FARM SETTINGS
-- ============================================================================
create table if not exists public.farm_settings (
  id uuid primary key default gen_random_uuid(),
  farm_name text not null default 'Van Mitra Farm',
  system_online boolean not null default true,
  geofence_center_lat double precision not null default 23.4120,
  geofence_center_lng double precision not null default 85.4400,
  geofence_radius_meters integer not null default 500 check (geofence_radius_meters > 0),
  warning_buffer_meters integer not null default 100 check (warning_buffer_meters >= 0),
  push_alerts_enabled boolean not null default true,
  sms_alerts_enabled boolean not null default false,
  critical_siren_enabled boolean not null default true,
  auto_scan_interval_sec integer not null default 30 check (auto_scan_interval_sec >= 5),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 3. ZONES
-- ============================================================================
create table if not exists public.zones (
  id uuid primary key default gen_random_uuid(),
  code text not null unique, -- e.g. 'Zone A'
  name text not null,        -- e.g. 'East Fence'
  status text not null default 'CLEAR' check (status in ('CLEAR', 'WARNING', 'RED')),
  preset_angle integer not null default 90 check (preset_angle between 0 and 360),
  preset_tilt integer not null default 0 check (preset_tilt between -90 and 90),
  preset_zoom integer not null default 1 check (preset_zoom between 1 and 20),
  latitude double precision,
  longitude double precision,
  radius_meters integer not null default 250,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 4. CAMERAS
-- ============================================================================
create table if not exists public.cameras (
  id uuid primary key default gen_random_uuid(),
  camera_code text not null unique, -- e.g. 'CAM-01'
  name text not null,               -- e.g. 'Camera 01'
  zone_id uuid references public.zones(id) on delete set null,
  zone_name text not null,          -- e.g. 'Zone A'
  location text not null,           -- e.g. 'East Fence'
  status text not null default 'Online' check (status in ('Online', 'Offline')),
  is_streaming boolean not null default false,
  stream_url text,
  angle integer not null default 90 check (angle between 0 and 360),
  tilt integer not null default 0 check (tilt between -90 and 90),
  zoom integer not null default 1 check (zoom between 1 and 20),
  mode text not null default 'Manual',
  last_animal text not null default 'None',
  last_detection_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 5. ALERTS / WILDLIFE DETECTIONS
-- ============================================================================
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  animal text not null,
  icon text not null default '🐾',
  count integer not null default 1 check (count >= 1),
  severity text not null check (severity in ('Critical', 'Warning')),
  zone_id uuid references public.zones(id) on delete set null,
  zone_name text not null,
  location text not null,
  camera_id uuid references public.cameras(id) on delete set null,
  source text not null default 'camera_ai' check (source in ('camera_ai', 'geofence', 'manual')),
  status text not null default 'active' check (status in ('active', 'acknowledged', 'resolved')),
  notes text,
  detected_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by uuid references public.profiles(id) on delete set null
);

create index if not exists idx_alerts_detected_at on public.alerts (detected_at desc);
create index if not exists idx_alerts_status on public.alerts (status);
create index if not exists idx_alerts_zone_name on public.alerts (zone_name);
create index if not exists idx_alerts_severity on public.alerts (severity);

-- Automatically recalculate zone status whenever alerts change
create or replace function public.sync_zone_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  target_zone text;
  has_critical boolean;
  has_warning boolean;
begin
  target_zone := coalesce(new.zone_name, old.zone_name);

  if target_zone is null then
    return coalesce(new, old);
  end if;

  select
    exists(
      select 1 from public.alerts
      where zone_name = target_zone and status = 'active' and severity = 'Critical'
    ),
    exists(
      select 1 from public.alerts
      where zone_name = target_zone and status = 'active' and severity = 'Warning'
    )
  into has_critical, has_warning;

  update public.zones
  set
    status = case
      when has_critical then 'RED'
      when has_warning then 'WARNING'
      else 'CLEAR'
    end,
    updated_at = now()
  where code = target_zone;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_alerts_sync_zone on public.alerts;
create trigger trg_alerts_sync_zone
  after insert or update or delete on public.alerts
  for each row execute function public.sync_zone_status();

-- ============================================================================
-- 6. ANIMALS & GPS TELEMETRY
-- ============================================================================
create table if not exists public.animals (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  species text not null default 'Livestock',
  icon text not null default '🐄',
  collar_id text unique,
  gps_online boolean not null default true,
  latitude double precision not null,
  longitude double precision not null,
  status text not null default 'safe' check (status in ('safe', 'warning', 'outside')),
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.animal_location_logs (
  id uuid primary key default gen_random_uuid(),
  animal_id uuid not null references public.animals(id) on delete cascade,
  latitude double precision not null,
  longitude double precision not null,
  distance_from_center_m double precision not null,
  status text not null check (status in ('safe', 'warning', 'outside')),
  recorded_at timestamptz not null default now()
);

create index if not exists idx_animal_logs_animal_time
  on public.animal_location_logs (animal_id, recorded_at desc);

-- ============================================================================
-- 7. UPDATED_AT TRIGGER HELPER
-- ============================================================================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_farm_settings_updated_at on public.farm_settings;
create trigger trg_farm_settings_updated_at before update on public.farm_settings
  for each row execute function public.set_updated_at();

drop trigger if exists trg_zones_updated_at on public.zones;
create trigger trg_zones_updated_at before update on public.zones
  for each row execute function public.set_updated_at();

drop trigger if exists trg_cameras_updated_at on public.cameras;
create trigger trg_cameras_updated_at before update on public.cameras
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) & GRANTS
-- ============================================================================
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

alter table public.profiles enable row level security;
alter table public.farm_settings enable row level security;
alter table public.zones enable row level security;
alter table public.cameras enable row level security;
alter table public.alerts enable row level security;
alter table public.animals enable row level security;
alter table public.animal_location_logs enable row level security;

-- Helper: check if current user is admin/farmer
create or replace function public.is_farm_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and is_active = true
      and role in ('admin', 'farmer', 'guard')
  );
$$;

-- Profiles policies
drop policy if exists "Authenticated users can view profiles" on public.profiles;
create policy "Authenticated users can view profiles"
  on public.profiles for select
  to authenticated
  using (true);

drop policy if exists "Users can insert own profile" on public.profiles;
create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Admins can manage all profiles" on public.profiles;
create policy "Admins can manage all profiles"
  on public.profiles for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin' and p.is_active = true
    )
  );

-- Farm settings policies
drop policy if exists "Authenticated users can view settings" on public.farm_settings;
create policy "Authenticated users can view settings"
  on public.farm_settings for select
  to authenticated
  using (true);

drop policy if exists "Operators can update settings" on public.farm_settings;
create policy "Operators can update settings"
  on public.farm_settings for update
  to authenticated
  using (public.is_farm_operator())
  with check (public.is_farm_operator());

-- Zones policies
drop policy if exists "Authenticated users can view zones" on public.zones;
create policy "Authenticated users can view zones"
  on public.zones for select
  to authenticated
  using (true);

drop policy if exists "Operators can update zones" on public.zones;
create policy "Operators can update zones"
  on public.zones for update
  to authenticated
  using (public.is_farm_operator())
  with check (public.is_farm_operator());

-- Cameras policies
drop policy if exists "Authenticated users can view cameras" on public.cameras;
create policy "Authenticated users can view cameras"
  on public.cameras for select
  to authenticated
  using (true);

drop policy if exists "Operators can control cameras" on public.cameras;
create policy "Operators can control cameras"
  on public.cameras for update
  to authenticated
  using (public.is_farm_operator())
  with check (public.is_farm_operator());

-- Alerts policies
drop policy if exists "Authenticated users can view alerts" on public.alerts;
create policy "Authenticated users can view alerts"
  on public.alerts for select
  to authenticated
  using (true);

drop policy if exists "Operators can insert alerts" on public.alerts;
create policy "Operators can insert alerts"
  on public.alerts for insert
  to authenticated
  with check (public.is_farm_operator());

drop policy if exists "Operators can update alerts" on public.alerts;
create policy "Operators can update alerts"
  on public.alerts for update
  to authenticated
  using (public.is_farm_operator())
  with check (public.is_farm_operator());

-- Animals & telemetry policies
drop policy if exists "Authenticated users can view animals" on public.animals;
create policy "Authenticated users can view animals"
  on public.animals for select
  to authenticated
  using (true);

drop policy if exists "Operators can manage animals" on public.animals;
create policy "Operators can manage animals"
  on public.animals for all
  to authenticated
  using (public.is_farm_operator())
  with check (public.is_farm_operator());

drop policy if exists "Authenticated users can view location logs" on public.animal_location_logs;
create policy "Authenticated users can view location logs"
  on public.animal_location_logs for select
  to authenticated
  using (true);

-- ============================================================================
-- 9. REALTIME PUBLICATION
-- ============================================================================
do $$
begin
  alter publication supabase_realtime add table public.alerts;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.cameras;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.zones;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.animals;
exception when duplicate_object then null;
end $$;
