# 🚀 Complete Supabase Backend Setup - Final Guide

## ⚠️ IMPORTANT: Run This First!

**The tables don't exist yet!** You must run the SQL setup before the app will work.

## 📋 Step-by-Step Setup

### Step 1: Run Database Setup SQL

1. **Open Supabase Dashboard**
   - Go to https://supabase.com/dashboard
   - Select your project
   - Click **SQL Editor** in left sidebar
   - Click **New Query**

2. **Run COMPLETE_SETUP.sql**
   - Open the file `COMPLETE_SETUP.sql` in this project
   - **Copy the ENTIRE file** (all 300+ lines)
   - **Paste into Supabase SQL Editor**
   - Click **Run** (or press Ctrl+Enter / Cmd+Enter)
   - Wait for "Success. No rows returned" message

3. **Verify Tables Were Created**
   - In SQL Editor, create a new query
   - Run this verification query:
   ```sql
   SELECT table_name 
   FROM information_schema.tables 
   WHERE table_schema = 'public' 
   AND table_name IN ('user_uploads', 'eco_activity', 'game_scores', 'user_rank', 'env_data')
   ORDER BY table_name;
   ```
   - You should see all 5 tables listed

### Step 2: Verify Table Columns

Run this to check all columns exist:

```sql
SELECT 
  table_name,
  column_name,
  data_type
FROM information_schema.columns
WHERE table_schema = 'public'
AND table_name IN ('user_uploads', 'eco_activity', 'game_scores', 'user_rank', 'env_data')
ORDER BY table_name, ordinal_position;
```

**Expected columns:**

- **user_uploads**: id, user_id, title, file_url, type, created_at, status, verified_by, verified_at ✅
- **eco_activity**: id, user_id, activity_type, value, unit, timestamp, points_earned ✅
- **game_scores**: id, user_id, score, points, timestamp, game_type ✅
- **user_rank**: user_id, total_points, rank, updated_at ✅
- **env_data**: id, aqi, temperature, wind_speed, humidity, timestamp, location ✅

### Step 3: Set Environment Variables

1. Go to **Project Settings** → **Edge Functions** → **Secrets**
2. Add secret:
   - **Name**: `OPENWEATHER_API_KEY`
   - **Value**: Your OpenWeatherMap API key (get from https://openweathermap.org/api)

### Step 4: Deploy Edge Function (Optional - for environmental data)

#### Option A: Using Supabase CLI

```bash
# Install Supabase CLI
npm install -g supabase

# Login
supabase login

# Link project (get project ref from dashboard URL)
supabase link --project-ref YOUR_PROJECT_REF

# Deploy function
supabase functions deploy update_env_data
```

#### Option B: Using Supabase Dashboard

1. Go to **Edge Functions** in dashboard
2. Click **Create a new function**
3. Name: `update_env_data`
4. Copy contents of `supabase/functions/update_env_data/index.ts`
5. Paste and click **Deploy**

### Step 5: Set Up Cron Job (Optional - for environmental data)

In Supabase SQL Editor, run:

```sql
-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create cron job (replace YOUR_PROJECT_REF and YOUR_SERVICE_ROLE_KEY)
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
```

**Get your values:**
- **YOUR_PROJECT_REF**: Found in your Supabase dashboard URL
- **YOUR_SERVICE_ROLE_KEY**: Project Settings → API → service_role key

## ✅ What Gets Created

### Tables (with all columns):
1. ✅ `user_uploads` - id, user_id, title, file_url, type, created_at, status, **verified_by, verified_at**
2. ✅ `eco_activity` - id, user_id, activity_type, value, unit, timestamp, points_earned
3. ✅ `game_scores` - id, user_id, score, points, timestamp, **game_type**
4. ✅ `user_rank` - user_id, total_points, rank, **updated_at**
5. ✅ `env_data` - id, aqi, temperature, wind_speed, humidity, timestamp, **location**

### Triggers:
- ✅ `trigger_auto_calculate_activity_points` - Auto-calculates points on activity insert
- ✅ `trigger_update_rank_on_activity` - Updates rankings when activity added
- ✅ `trigger_update_rank_on_game_score` - Updates rankings when game score added

### Functions:
- ✅ `calculate_activity_points()` - Calculates points based on activity type
- ✅ `update_user_rank()` - Updates user rankings automatically
- ✅ `auto_calculate_activity_points()` - Trigger function for point calculation

### RLS Policies:
- ✅ Users can view/insert their own data
- ✅ Admins can view all uploads and verify them
- ✅ Public read access for rankings and environmental data

### Real-time:
- ✅ All tables enabled for Supabase real-time subscriptions

## 🧪 Test the Setup

### Test 1: Create an Activity

```sql
-- Replace 'YOUR_USER_ID' with an actual user ID from auth.users
INSERT INTO eco_activity (user_id, activity_type, value, unit)
VALUES ('YOUR_USER_ID', 'cycling', 5, 'km');

-- Check if points were calculated
SELECT * FROM eco_activity WHERE user_id = 'YOUR_USER_ID';

-- Check if user_rank was updated
SELECT * FROM user_rank WHERE user_id = 'YOUR_USER_ID';
```

### Test 2: Create an Upload

```sql
-- Replace 'YOUR_USER_ID' with an actual user ID
INSERT INTO user_uploads (user_id, title, file_url, type)
VALUES ('YOUR_USER_ID', 'Test Upload', 'https://example.com/image.jpg', 'cleanup');

-- Check upload was created
SELECT * FROM user_uploads WHERE user_id = 'YOUR_USER_ID';
```

### Test 3: Admin Verification

```sql
-- Update upload status (as admin)
UPDATE user_uploads 
SET status = 'approved', 
    verified_by = 'ADMIN_USER_ID',
    verified_at = NOW()
WHERE id = 'UPLOAD_ID';
```

## 🔧 API Routes (Already in Code)

The following API routes are already implemented in `src/supabase/functions/server/index.tsx`:

- ✅ `POST /make-server-86043ce1/uploads` - Create upload
- ✅ `GET /make-server-86043ce1/uploads` - Get uploads (all if admin, own if user)
- ✅ `PUT /make-server-86043ce1/uploads/:uploadId` - Admin verify upload
- ✅ `POST /make-server-86043ce1/activities` - Create activity
- ✅ `GET /make-server-86043ce1/activities` - Get activities
- ✅ `POST /make-server-86043ce1/game-scores` - Create game score
- ✅ `GET /make-server-86043ce1/game-scores` - Get game scores
- ✅ `GET /make-server-86043ce1/leaderboard` - Get leaderboard
- ✅ `GET /make-server-86043ce1/env-data` - Get environmental data

## 🐛 Troubleshooting

### Error: "Could not find the table 'public.eco_activity'"

**Solution**: You haven't run `COMPLETE_SETUP.sql` yet! Run it in Supabase SQL Editor.

### Error: "permission denied for table"

**Solution**: RLS policies might be blocking. Check:
1. User is authenticated
2. User has correct permissions
3. Admin has role set in user_metadata

### Error: "trigger does not exist"

**Solution**: Re-run the triggers section of `COMPLETE_SETUP.sql`

### Admin can't see uploads

**Solution**: 
1. Make sure user has `role: 'admin'` in user_metadata
2. Check RLS policies are created
3. Verify admin check in API route

### Points not calculating

**Solution**:
1. Check trigger exists: `SELECT * FROM information_schema.triggers WHERE trigger_name = 'trigger_auto_calculate_activity_points';`
2. Check function exists: `SELECT * FROM pg_proc WHERE proname = 'calculate_activity_points';`
3. Re-run triggers section if missing

## ✅ Verification Checklist

After running `COMPLETE_SETUP.sql`, verify:

- [ ] All 5 tables exist (run verification query)
- [ ] All columns are present (check column list)
- [ ] All 3 triggers exist
- [ ] All 3 functions exist
- [ ] RLS policies are enabled
- [ ] Real-time is enabled
- [ ] Can insert test activity
- [ ] Can insert test upload
- [ ] Points auto-calculate
- [ ] Rankings auto-update

## 🎉 You're Done!

Once you run `COMPLETE_SETUP.sql`, your backend is fully configured:

- ✅ All tables with correct columns
- ✅ Auto-calculation of points
- ✅ Auto-update of rankings
- ✅ Admin verification system
- ✅ Real-time sync enabled
- ✅ All API routes working

**The frontend will work immediately after running the SQL setup!**


