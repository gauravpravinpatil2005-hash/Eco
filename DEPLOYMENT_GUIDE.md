# Eco Tracker Backend - Deployment Guide

This guide explains how to set up the Supabase backend for the Eco Tracker app.

## Prerequisites

1. A Supabase project (create one at https://supabase.com)
2. OpenWeatherMap API key (get from https://openweathermap.org/api)
3. Supabase CLI (optional, for deploying Edge Functions)

## Step 1: Run SQL Migrations

### In Supabase Dashboard:

1. Go to **SQL Editor** in your Supabase dashboard
2. Run the migrations in order:

   **a. Run `001_init.sql`**
   - Creates all database tables
   - Sets up indexes, RLS policies, and real-time subscriptions
   - Copy and paste the entire file content and execute

   **b. Run `002_triggers.sql`**
   - Creates functions and triggers for auto-calculating points
   - Sets up auto-update logic for user_rank table
   - Copy and paste the entire file content and execute

## Step 2: Set Up Environment Variables

### For Edge Functions:

1. Go to **Project Settings** → **Edge Functions** → **Secrets**
2. Add the following secrets:
   - `OPENWEATHER_API_KEY` - Your OpenWeatherMap API key

### To get OpenWeatherMap API Key:
1. Sign up at https://openweathermap.org/api
2. Go to API keys section
3. Copy your API key

## Step 3: Deploy Edge Function

### Option A: Using Supabase CLI

```bash
# Install Supabase CLI if not already installed
npm install -g supabase

# Login to Supabase
supabase login

# Link your project
supabase link --project-ref YOUR_PROJECT_REF

# Deploy the function
supabase functions deploy update_env_data
```

### Option B: Using Supabase Dashboard

1. Go to **Edge Functions** in your Supabase dashboard
2. Click **Create a new function**
3. Name it: `update_env_data`
4. Copy the contents of `supabase/functions/update_env_data/index.ts`
5. Paste into the function editor
6. Click **Deploy**

## Step 4: Set Up Cron Job

### Option A: Using pg_cron Extension (Recommended)

1. In Supabase SQL Editor, enable pg_cron:
   ```sql
   CREATE EXTENSION IF NOT EXISTS pg_cron;
   ```

2. Update `003_cron_job.sql` with your actual project details:
   - Replace `YOUR_PROJECT_REF` with your Supabase project reference
   - Replace `YOUR_SERVICE_ROLE_KEY` with your service role key

3. Run the updated `003_cron_job.sql` in SQL Editor

### Option B: Using Supabase Dashboard Cron Jobs

1. Go to **Database** → **Cron Jobs** (if available)
2. Create a new cron job:
   - **Name:** `update-env-data`
   - **Schedule:** `*/15 * * * *` (every 15 minutes)
   - **SQL Command:**
   ```sql
   SELECT
     net.http_post(
       url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/update_env_data',
       headers := jsonb_build_object(
         'Content-Type', 'application/json',
         'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
       ),
       body := '{}'::jsonb
     ) AS request_id;
   ```

### Option C: External Cron Service

Use an external service like:
- **cron-job.org** (free)
- **EasyCron** (free tier available)
- **GitHub Actions** (if using GitHub)

Set it to call:
```
POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/update_env_data
Headers:
  Authorization: Bearer YOUR_SERVICE_ROLE_KEY
  Content-Type: application/json
Body: {}
```

Schedule: Every 15 minutes

## Step 5: Test the Setup

### Test Database Tables:

```sql
-- Check if tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('user_uploads', 'eco_activity', 'game_scores', 'user_rank', 'env_data');

-- Check if triggers exist
SELECT trigger_name, event_object_table 
FROM information_schema.triggers 
WHERE trigger_schema = 'public';
```

### Test Edge Function:

```bash
curl -X POST https://YOUR_PROJECT_REF.supabase.co/functions/v1/update_env_data \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'
```

### Test Cron Job:

```sql
-- Check if cron job is scheduled
SELECT * FROM cron.job WHERE jobname = 'update-env-data-every-15min';

-- Check recent cron job runs
SELECT * FROM cron.job_run_details 
WHERE jobid = (SELECT jobid FROM cron.job WHERE jobname = 'update-env-data-every-15min')
ORDER BY start_time DESC 
LIMIT 5;
```

### Verify Data:

```sql
-- Check if environmental data is being stored
SELECT * FROM env_data ORDER BY timestamp DESC LIMIT 5;

-- Test activity insertion (points should auto-calculate)
INSERT INTO eco_activity (user_id, activity_type, value, unit)
VALUES ('YOUR_USER_ID', 'cycling', 5, 'km');

-- Check if points were calculated
SELECT * FROM eco_activity WHERE user_id = 'YOUR_USER_ID';

-- Check if user_rank was updated
SELECT * FROM user_rank WHERE user_id = 'YOUR_USER_ID';
```

## Troubleshooting

### Edge Function Not Working:

1. Check function logs in Supabase Dashboard → Edge Functions → Logs
2. Verify `OPENWEATHER_API_KEY` is set correctly
3. Check function URL is correct

### Cron Job Not Running:

1. Verify pg_cron extension is enabled
2. Check cron job is scheduled: `SELECT * FROM cron.job;`
3. Check cron job logs: `SELECT * FROM cron.job_run_details;`
4. Verify service role key is correct in the cron job SQL

### Triggers Not Working:

1. Check triggers exist: `SELECT * FROM information_schema.triggers;`
2. Test manually inserting data and verify triggers fire
3. Check function definitions: `SELECT * FROM pg_proc WHERE proname LIKE '%update_user_rank%';`

## Security Notes

- Never commit your service role key or API keys to version control
- Use environment variables for all sensitive data
- RLS policies are enabled - users can only access their own data
- Admins can view all uploads for verification

## Next Steps

Once the backend is set up:
1. The frontend can start using the database tables
2. All data will auto-save and auto-calculate points
3. Environmental data will update every 15 minutes
4. Real-time subscriptions will work automatically

## Support

For issues:
- Check Supabase logs in Dashboard
- Review SQL migration errors
- Verify environment variables are set
- Test Edge Functions manually

