# Eco Tracker Backend - Supabase Setup Guide

This document describes the Supabase backend implementation for the Eco Tracker app.

## Database Tables

### 1. `user_uploads`
Stores user uploads (proof of eco-activities) that require admin verification.

**Columns:**
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key to auth.users)
- `title` (TEXT)
- `file_url` (TEXT)
- `type` (TEXT)
- `created_at` (TIMESTAMPTZ)
- `status` (TEXT: 'pending', 'approved', 'rejected')
- `verified_by` (UUID, Foreign Key to auth.users, nullable)
- `verified_at` (TIMESTAMPTZ, nullable)

### 2. `eco_activity`
Stores eco-friendly activities performed by users. Points are auto-calculated by database triggers.

**Columns:**
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key to auth.users)
- `activity_type` (TEXT: 'cycling', 'walking', 'public_transport', 'recycling', 'energy_saved', 'water_saved')
- `value` (NUMERIC)
- `unit` (TEXT)
- `timestamp` (TIMESTAMPTZ)
- `points_earned` (INTEGER, auto-calculated)

### 3. `game_scores`
Stores game scores and points earned from games.

**Columns:**
- `id` (UUID, Primary Key)
- `user_id` (UUID, Foreign Key to auth.users)
- `score` (INTEGER)
- `points` (INTEGER)
- `timestamp` (TIMESTAMPTZ)
- `game_type` (TEXT, nullable)

### 4. `user_rank`
Stores user rankings based on total points. Auto-updated by triggers.

**Columns:**
- `user_id` (UUID, Primary Key, Foreign Key to auth.users)
- `total_points` (INTEGER)
- `rank` (INTEGER, nullable, auto-calculated)
- `updated_at` (TIMESTAMPTZ)

### 5. `env_data`
Stores real-time environmental data (AQI, temperature, wind speed, humidity).

**Columns:**
- `id` (UUID, Primary Key)
- `aqi` (INTEGER, nullable)
- `temperature` (NUMERIC, nullable)
- `wind_speed` (NUMERIC, nullable)
- `humidity` (NUMERIC, nullable)
- `timestamp` (TIMESTAMPTZ)
- `location` (TEXT, nullable)

## Database Functions & Triggers

### Auto-Calculate Activity Points
- **Function:** `calculate_activity_points(activity_type, value, unit)`
- **Trigger:** `trigger_auto_calculate_activity_points` (BEFORE INSERT on eco_activity)
- Automatically calculates points based on activity type:
  - Cycling: 10 points per km
  - Walking: 5 points per km
  - Public Transport: 15 points per trip
  - Recycling: 20 points per kg
  - Energy Saved: 2 points per kWh
  - Water Saved: 1 point per liter

### Auto-Update User Rank
- **Function:** `update_user_rank()`
- **Triggers:**
  - `trigger_update_rank_on_activity` (AFTER INSERT/UPDATE on eco_activity)
  - `trigger_update_rank_on_game_score` (AFTER INSERT/UPDATE on game_scores)
- Automatically recalculates total_points and rank for all users when activities or game scores are added/updated.

## Setup Instructions

### 1. Run SQL Migrations

Execute the SQL migration files in your Supabase SQL Editor:

1. `supabase/migrations/001_create_tables.sql` - Creates all tables, indexes, RLS policies, and enables real-time
2. `supabase/migrations/002_create_functions_and_triggers.sql` - Creates functions and triggers for auto-calculations

### 2. Configure Environment Variables

Set these environment variables in your Supabase project settings (for Edge Functions):

- `OPENWEATHER_API_KEY` - Get from https://openweathermap.org/api
- `AIRVISUAL_API_KEY` - Get from https://www.iqair.com/air-pollution-data-api (optional, but recommended for better AQI data)

### 3. Deploy Edge Functions

Deploy the Supabase Edge Functions:

```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Login to Supabase
supabase login

# Link your project
supabase link --project-ref your-project-ref

# Deploy functions
supabase functions deploy env-data-fetcher
supabase functions deploy auto-save
```

### 4. Set Up Cron Job for Environmental Data

In Supabase Dashboard:
1. Go to Database → Cron Jobs
2. Create a new cron job:
   - **Name:** `fetch-env-data`
   - **Schedule:** `*/5 * * * *` (every 5 minutes)
   - **SQL Command:**
   ```sql
   SELECT net.http_post(
     url := 'https://your-project-ref.supabase.co/functions/v1/env-data-fetcher',
     headers := '{"Content-Type": "application/json", "Authorization": "Bearer YOUR_SERVICE_ROLE_KEY"}'::jsonb,
     body := '{}'::jsonb
   );
   ```

Alternatively, you can call the function manually or set up an external cron service.

## API Endpoints

### Activities
- `POST /make-server-86043ce1/activities` - Create activity (auto-saved, points auto-calculated)
- `GET /make-server-86043ce1/activities` - Get user activities

### Game Scores
- `POST /make-server-86043ce1/game-scores` - Create game score (auto-saved, points auto-update rank)
- `GET /make-server-86043ce1/game-scores` - Get user game scores

### User Uploads
- `POST /make-server-86043ce1/uploads` - Create upload (auto-saved with 'pending' status)
- `GET /make-server-86043ce1/uploads` - Get uploads (all if admin, own if user)
- `PUT /make-server-86043ce1/uploads/:uploadId` - Update upload status (admin only)

### Leaderboard
- `GET /make-server-86043ce1/leaderboard` - Get leaderboard from user_rank table

### Environmental Data
- `GET /make-server-86043ce1/env-data` - Get latest environmental data
- `GET /make-server-86043ce1/env-data/history?limit=100` - Get environmental data history

## Real-Time Subscriptions

All tables are enabled for real-time subscriptions. Use the Supabase client to subscribe:

```typescript
import { subscribeToUserUploads, subscribeToEcoActivity, subscribeToGameScores, subscribeToUserRank, subscribeToEnvData } from './utils/supabase/database';

// Subscribe to user uploads
const channel = subscribeToUserUploads((payload) => {
  console.log('Upload changed:', payload);
});

// Subscribe to eco activities
subscribeToEcoActivity((payload) => {
  console.log('Activity changed:', payload);
});

// Subscribe to game scores
subscribeToGameScores((payload) => {
  console.log('Game score changed:', payload);
});

// Subscribe to user rank
subscribeToUserRank((payload) => {
  console.log('Rank changed:', payload);
});

// Subscribe to environmental data
subscribeToEnvData((payload) => {
  console.log('Env data changed:', payload);
});
```

## Data Flow

1. **User Uploads:**
   - User uploads file → Saved to `user_uploads` with status 'pending'
   - Admin verifies → Updates status to 'approved' or 'rejected'

2. **Eco Activities:**
   - User logs activity → Saved to `eco_activity`
   - Trigger calculates points → Updates `points_earned`
   - Trigger updates `user_rank` → Recalculates total_points and rank

3. **Game Scores:**
   - User completes game → Saved to `game_scores`
   - Trigger updates `user_rank` → Recalculates total_points and rank

4. **Environmental Data:**
   - Cron job calls `env-data-fetcher` function every 5 minutes
   - Function fetches data from OpenWeather/AirVisual APIs
   - Data saved to `env_data` table
   - Real-time subscribers receive updates

## Security

- Row Level Security (RLS) is enabled on all tables
- Users can only view/modify their own data (except user_rank and env_data which are public read)
- Admins have special permissions to view all uploads and verify them
- All API endpoints require authentication

## Notes

- The frontend remains unchanged - all backend logic is handled server-side
- Points calculation and ranking are fully automated via database triggers
- Real-time sync is enabled for all tables using Supabase real-time API
- Environmental data is fetched automatically every few minutes

