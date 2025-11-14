# Eco Tracker - Complete Supabase Backend Setup Guide

This guide will help you connect your existing Eco Tracker frontend to a fully functional Supabase backend.

## 🎯 Overview

The backend includes:
- ✅ 5 database tables (user_uploads, eco_activity, game_scores, user_rank, env_data)
- ✅ Auto-calculation of eco points based on activity type
- ✅ Auto-update of user rankings when points change
- ✅ Admin verification system for uploads
- ✅ Real-time environmental data fetching (every 10 minutes)
- ✅ Real-time sync via Supabase subscriptions
- ✅ All logic server-side, frontend unchanged

## 📋 Prerequisites

1. **Supabase Account**: Sign up at https://supabase.com
2. **OpenWeatherMap API Key**: Get from https://openweathermap.org/api (free tier available)
3. **Supabase Project**: Create a new project in Supabase dashboard

## 🚀 Step-by-Step Setup

### Step 1: Create Supabase Project

1. Go to https://supabase.com and sign in
2. Click "New Project"
3. Fill in:
   - **Name**: Eco Tracker
   - **Database Password**: (save this securely)
   - **Region**: Choose closest to your users
4. Wait for project to be created (2-3 minutes)

### Step 2: Run Database Migrations

1. In Supabase Dashboard, go to **SQL Editor**
2. Click **New Query**

#### Run Migration 001: Create Tables

Copy and paste the entire contents of `supabase/migrations/001_init.sql` and execute.

This creates:
- `user_uploads` table
- `eco_activity` table
- `game_scores` table
- `user_rank` table
- `env_data` table
- Indexes, RLS policies, and real-time subscriptions

#### Run Migration 002: Create Triggers

Copy and paste the entire contents of `supabase/migrations/002_triggers.sql` and execute.

This creates:
- Auto-calculation of activity points
- Auto-update of user rankings
- Triggers that run automatically

### Step 3: Configure Environment Variables

1. In Supabase Dashboard, go to **Project Settings** → **Edge Functions** → **Secrets**
2. Add the following secret:
   - **Name**: `OPENWEATHER_API_KEY`
   - **Value**: Your OpenWeatherMap API key

#### Get OpenWeatherMap API Key:

1. Go to https://openweathermap.org/api
2. Sign up for a free account
3. Go to **API keys** section
4. Copy your API key
5. Paste it in Supabase secrets

### Step 4: Deploy Edge Function

#### Option A: Using Supabase CLI (Recommended)

```bash
# Install Supabase CLI
npm install -g supabase

# Login to Supabase
supabase login

# Link your project (get project ref from Supabase dashboard URL)
supabase link --project-ref YOUR_PROJECT_REF

# Deploy the function
supabase functions deploy update_env_data
```

#### Option B: Using Supabase Dashboard

1. Go to **Edge Functions** in Supabase dashboard
2. Click **Create a new function**
3. Name it: `update_env_data`
4. Copy contents of `supabase/functions/update_env_data/index.ts`
5. Paste into the function editor
6. Click **Deploy**

### Step 5: Set Up Cron Job

#### Option A: Using pg_cron (Recommended)

1. In SQL Editor, enable pg_cron:
   ```sql
   CREATE EXTENSION IF NOT EXISTS pg_cron;
   ```

2. Get your project details:
   - **Project Ref**: Found in your Supabase dashboard URL
   - **Service Role Key**: Found in Project Settings → API → service_role key

3. Update `supabase/migrations/003_cron_job.sql`:
   - Replace `YOUR_PROJECT_REF` with your actual project reference
   - Replace `YOUR_SERVICE_ROLE_KEY` with your service role key

4. Run the updated SQL in SQL Editor

#### Option B: Using External Cron Service

Use a service like **cron-job.org** (free):

1. Sign up at https://cron-job.org
2. Create a new cron job:
   - **URL**: `https://YOUR_PROJECT_REF.supabase.co/functions/v1/update_env_data`
   - **Schedule**: Every 10 minutes (`*/10 * * * *`)
   - **Method**: POST
   - **Headers**:
     ```
     Authorization: Bearer YOUR_SERVICE_ROLE_KEY
     Content-Type: application/json
     ```
   - **Body**: `{}`

### Step 6: Update Frontend Configuration

1. Open `src/utils/supabase/info.tsx`
2. Verify your project ID and anon key are correct (they should already be there)
3. If not, get them from:
   - **Project Settings** → **API** → **Project URL** and **anon public** key

### Step 7: Test the Setup

#### Test Database Tables:

```sql
-- Check tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('user_uploads', 'eco_activity', 'game_scores', 'user_rank', 'env_data');
```

#### Test Edge Function:

```bash
curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/update_env_data \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'
```

#### Test Triggers:

```sql
-- Create a test user first (via auth.signup in your app)
-- Then test activity insertion
INSERT INTO eco_activity (user_id, activity_type, value, unit)
VALUES ('YOUR_USER_ID', 'cycling', 5, 'km');

-- Check if points were calculated
SELECT * FROM eco_activity WHERE user_id = 'YOUR_USER_ID';

-- Check if user_rank was updated
SELECT * FROM user_rank WHERE user_id = 'YOUR_USER_ID';
```

## 🔐 Admin Setup

To create an admin user:

1. Sign up a regular user through your app
2. In Supabase Dashboard → **Authentication** → **Users**
3. Find the user and click **Edit**
4. In **User Metadata**, add:
   ```json
   {
     "role": "admin"
   }
   ```
5. Save

Now this user can verify uploads in the admin dashboard.

## 📊 How It Works

### Activity Tracking:
1. User tracks activity in Tracker Screen
2. Activity saved to `eco_activity` table
3. Trigger calculates points automatically
4. Trigger updates `user_rank.total_points`
5. Trigger recalculates all user ranks
6. Frontend receives real-time update via subscription

### Game Scores:
1. User plays game and earns points
2. Score saved to `game_scores` table
3. Trigger updates `user_rank.total_points`
4. Trigger recalculates all user ranks
5. Frontend receives real-time update

### User Uploads:
1. User uploads proof of activity
2. Saved to `user_uploads` with status 'pending'
3. Admin views in admin dashboard
4. Admin approves/rejects
5. Status updated in database
6. User sees updated status in real-time

### Environmental Data:
1. Cron job runs every 10 minutes
2. Calls `update_env_data` Edge Function
3. Function fetches from OpenWeatherMap API
4. Data saved to `env_data` table
5. Frontend subscribes to real-time updates

## 🐛 Troubleshooting

### Edge Function Not Working:
- Check function logs in Supabase Dashboard → Edge Functions → Logs
- Verify `OPENWEATHER_API_KEY` is set correctly
- Check function URL is correct

### Cron Job Not Running:
- Verify pg_cron extension is enabled: `SELECT * FROM pg_extension WHERE extname = 'pg_cron';`
- Check cron job exists: `SELECT * FROM cron.job;`
- Check cron job logs: `SELECT * FROM cron.job_run_details ORDER BY start_time DESC LIMIT 10;`
- Verify service role key is correct

### Triggers Not Working:
- Check triggers exist: `SELECT * FROM information_schema.triggers WHERE trigger_schema = 'public';`
- Test manually: Insert a row and check if trigger fires
- Check function definitions: `SELECT * FROM pg_proc WHERE proname LIKE '%update_user_rank%';`

### Real-time Not Working:
- Verify real-time is enabled: Check Supabase Dashboard → Database → Replication
- Check RLS policies allow reads
- Verify subscription code is correct

### Points Not Calculating:
- Check activity type matches expected values
- Verify trigger is attached: `SELECT * FROM information_schema.triggers WHERE event_object_table = 'eco_activity';`
- Check function returns correct points

## 📝 Activity Type Mapping

The service maps frontend activity types to database types:

- `walking` → `walking` (5 points/km)
- `running` → `cycling` (10 points/km)
- `cycling` → `cycling` (10 points/km)
- `hiking` → `walking` (5 points/km)
- `skating` → `cycling` (10 points/km)
- `scooter` → `cycling` (10 points/km)
- `recycling` → `recycling` (20 points/kg)
- `tree_planting` → `recycling` (20 points/kg)
- `water_conservation` → `water_saved` (1 point/liter)
- `energy_saving` → `energy_saved` (2 points/kWh)
- `public_transport` → `public_transport` (15 points/trip)

## 🎉 You're Done!

Your Eco Tracker app is now fully connected to Supabase with:
- ✅ Auto-saving of all activities, games, and uploads
- ✅ Auto-calculation of points
- ✅ Auto-updating of rankings
- ✅ Admin verification system
- ✅ Real-time environmental data
- ✅ Real-time sync across all features

The frontend remains unchanged - all backend logic is handled server-side!

## 📚 Additional Resources

- [Supabase Documentation](https://supabase.com/docs)
- [OpenWeatherMap API Docs](https://openweathermap.org/api)
- [Supabase Real-time Guide](https://supabase.com/docs/guides/realtime)
- [Row Level Security Guide](https://supabase.com/docs/guides/auth/row-level-security)

## 🆘 Need Help?

If you encounter issues:
1. Check Supabase logs in Dashboard
2. Review SQL migration errors
3. Verify environment variables
4. Test Edge Functions manually
5. Check cron job execution logs

