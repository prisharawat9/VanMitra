-- Van Mitra Smart Farm - Emergency Aid Logs Table
create table if not exists public.emergency_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  injury_type text not null,
  severity text not null check (severity in ('Low', 'Moderate', 'Critical')),
  latitude double precision,
  longitude double precision,
  location_name text,
  nearest_hospital text,
  status text not null default 'open' check (status in ('open', 'dispatched', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_emergency_logs_created_at
  on public.emergency_logs (created_at desc);

grant select, insert, update on public.emergency_logs to authenticated, service_role;

alter table public.emergency_logs enable row level security;

drop policy if exists "Authenticated users can view emergency logs" on public.emergency_logs;
create policy "Authenticated users can view emergency logs"
  on public.emergency_logs for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can create emergency logs" on public.emergency_logs;
create policy "Authenticated users can create emergency logs"
  on public.emergency_logs for insert
  to authenticated
  with check (true);

drop policy if exists "Operators can update emergency logs" on public.emergency_logs;
create policy "Operators can update emergency logs"
  on public.emergency_logs for update
  to authenticated
  using (public.is_farm_operator())
  with check (public.is_farm_operator());
