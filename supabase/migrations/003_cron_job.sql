-- Eco Tracker Backend - Cron Job Setup
-- Creates a cron job to call update_env_data function every 15 minutes

-- Note: This requires pg_cron extension to be enabled in Supabase
-- Enable it first: CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create cron job to fetch environmental data every 10 minutes
-- Replace 'YOUR_PROJECT_REF' with your actual Supabase project reference
-- Replace 'YOUR_SERVICE_ROLE_KEY' with your actual service role key

SELECT cron.schedule(
  'update-env-data-every-10min',
  '*/10 * * * *', -- Every 10 minutes
  $$
  SELECT
    net.http_post(
      url := 'https://YOUR_PROJECT_REF.supabase.co/functions/v1/update_env_data',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer YOUR_SERVICE_ROLE_KEY'
      ),
      body := '{}'::jsonb
    ) AS request_id;
  $$
);

-- To view scheduled cron jobs:
-- SELECT * FROM cron.job;

-- To unschedule the cron job:
-- SELECT cron.unschedule('update-env-data-every-15min');

-- Alternative: If pg_cron is not available, use Supabase Dashboard:
-- 1. Go to Database → Cron Jobs
-- 2. Create new cron job with:
--    - Name: update-env-data
--    - Schedule: */10 * * * *
--    - SQL: (use the SELECT net.http_post query above)

