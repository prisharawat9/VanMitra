# Van Mitra (`DETECT • ALERT • PROTECT`)

Smart farm wildlife intrusion detection and livestock geofencing application built with **Expo (React Native)** and **Supabase**.

## Branch Organization

- `main`: Full integrated application (frontend + backend)
- `frontend`: Expo Router / React Native mobile & web client (`app/`, `components/`, `services/`, `data/`, `constants/`, `hooks/`)
- `backend`: Supabase database schema, RLS policies, seed data, and Edge Functions (`supabase/`)

## Features

- **Authentication & Team Roles:** Supabase Auth (`admin`, `farmer`, `guard`, `viewer`)
- **Dashboard:** Live active alerts count, warning zones, online cameras, zone status grid (`Zone A`–`Zone D`), and recent detections
- **Alerts:** Filterable intrusion alerts by severity, zone, or animal with Realtime updates and status lifecycle (`active` → `acknowledged` → `resolved`)
- **Camera & PTZ Control:** Camera switcher, power/streaming toggle, pan/tilt/zoom controls, auto patrol, and zone presets
- **GeoFence & Live Map:** Real-time collared animal tracking (`safe`, `warning`, `outside`) with configurable fence center, radius, and warning buffer
- **Hospital Aid & Emergency Assistant:** GPS + OpenStreetMap Overpass API hospital discovery with Haversine distance, travel ETA, Google Maps navigation, injury/severity first-aid guides, and Supabase SOS logging
- **Financial Aid:** Real-time nearby bank & ATM discovery via OpenStreetMap Overpass API with Haversine distance sorting and Google Maps directions
- **Reports & Settings:** Intrusion analytics and notification/system preferences

## Setup

### 1. Backend (Supabase)
1. Create a Supabase project and run:
   - `supabase/migrations/20261201000001_initial_schema.sql`
   - `supabase/seed.sql`
2. Deploy Edge Functions in `supabase/functions/`:
   - `ingest-detection`
   - `camera-control`
   - `ingest-gps`
   - `dashboard-summary`

### 2. Frontend (Expo)
1. Copy `.env.example` to `.env` and fill in your `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`.
2. Install dependencies and run:
   ```bash
   npm install
   npm run typecheck
   npx expo start
   ```
