# 🚨 URGENT: Database Tables Not Found - Quick Fix

## The Problem
You're getting errors:
- `Could not find the table 'public.eco_activity' in the schema cache`
- `Could not find the table 'public.user_uploads' in the schema cache`

**This means the database tables haven't been created yet!**

## ✅ Quick Fix (5 minutes)

### Step 1: Open Supabase SQL Editor

1. Go to your Supabase Dashboard: https://supabase.com/dashboard
2. Select your project
3. Click on **SQL Editor** in the left sidebar
4. Click **New Query**

### Step 2: Run the Setup SQL

1. Open the file `QUICK_SETUP.sql` in this project
2. **Copy the ENTIRE contents** of `QUICK_SETUP.sql`
3. **Paste it into the Supabase SQL Editor**
4. Click **Run** (or press Ctrl+Enter / Cmd+Enter)

### Step 3: Verify Tables Were Created

1. In the SQL Editor, create a new query
2. Open the file `VERIFY_TABLES.sql`
3. Copy and paste it into SQL Editor
4. Click **Run**
5. You should see ✅ EXISTS for all tables, triggers, and functions

## 📋 What Gets Created

The setup script creates:

1. **5 Tables:**
   - `user_uploads` - For user uploads
   - `eco_activity` - For tracking activities
   - `game_scores` - For game scores
   - `user_rank` - For user rankings
   - `env_data` - For environmental data

2. **Indexes** - For better performance

3. **RLS Policies** - For security (users can only see their own data)

4. **Triggers** - Auto-calculate points and update rankings

5. **Functions** - For point calculation and ranking

## ✅ After Running the Setup

Once you run `QUICK_SETUP.sql`, your app should work! Try:

1. **Tracking an activity** - Should save to `eco_activity` table
2. **Uploading a file** - Should save to `user_uploads` table
3. **Admin login** - Should see all uploads

## 🔍 Troubleshooting

### If you get errors:

1. **"relation already exists"** - Tables already exist, that's fine! The script uses `IF NOT EXISTS`
2. **"permission denied"** - Make sure you're using the SQL Editor (not a restricted user)
3. **"syntax error"** - Make sure you copied the ENTIRE file, including all semicolons

### If tables still don't appear:

1. Refresh your Supabase dashboard
2. Go to **Table Editor** - you should see the 5 tables listed
3. If not, check the SQL Editor for any error messages

## 📞 Still Having Issues?

1. Check the SQL Editor for error messages
2. Make sure you're in the correct Supabase project
3. Verify you have admin access to the project
4. Try running `VERIFY_TABLES.sql` to see what's missing

## 🎯 Next Steps After Setup

Once tables are created:

1. ✅ Tracking will work - activities save to `eco_activity`
2. ✅ Uploads will work - files save to `user_uploads`
3. ✅ Admin dashboard will show uploads
4. ✅ Points will auto-calculate
5. ✅ Rankings will auto-update

**That's it! Just run `QUICK_SETUP.sql` and you're done!** 🚀

