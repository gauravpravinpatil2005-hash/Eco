-- ============================================
-- ECO TRACKER - COMPLETE DATABASE SETUP
-- ============================================
-- Run this ENTIRE file in Supabase SQL Editor
-- This creates all tables, triggers, and policies
-- ============================================

-- ============================================
-- STEP 1: DROP EXISTING TABLES (if needed)
-- ============================================
-- Uncomment these if you need to start fresh
-- DROP TABLE IF EXISTS user_uploads CASCADE;
-- DROP TABLE IF EXISTS eco_activity CASCADE;
-- DROP TABLE IF EXISTS game_scores CASCADE;
-- DROP TABLE IF EXISTS user_rank CASCADE;
-- DROP TABLE IF EXISTS env_data CASCADE;

-- ============================================
-- STEP 2: CREATE TABLES WITH ALL COLUMNS
-- ============================================

-- Create user_uploads table (with verified_by, verified_at, and location)
CREATE TABLE IF NOT EXISTS user_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_url TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMPTZ,
  location TEXT
);

-- Create eco_activity table
CREATE TABLE IF NOT EXISTS eco_activity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  value NUMERIC NOT NULL,
  unit TEXT NOT NULL,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  points_earned INTEGER DEFAULT 0
);

-- Create game_scores table (with game_type)
CREATE TABLE IF NOT EXISTS game_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  game_type TEXT
);

-- Create user_rank table (with updated_at)
CREATE TABLE IF NOT EXISTS user_rank (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_points INTEGER NOT NULL DEFAULT 0,
  rank INTEGER,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create env_data table (with location)
CREATE TABLE IF NOT EXISTS env_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aqi INTEGER,
  temperature NUMERIC,
  wind_speed NUMERIC,
  humidity NUMERIC,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  location TEXT
);

-- ============================================
-- STEP 3: CREATE INDEXES
-- ============================================

CREATE INDEX IF NOT EXISTS idx_user_uploads_user_id ON user_uploads(user_id);
CREATE INDEX IF NOT EXISTS idx_user_uploads_status ON user_uploads(status);
CREATE INDEX IF NOT EXISTS idx_user_uploads_created_at ON user_uploads(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_eco_activity_user_id ON eco_activity(user_id);
CREATE INDEX IF NOT EXISTS idx_eco_activity_timestamp ON eco_activity(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_game_scores_user_id ON game_scores(user_id);
CREATE INDEX IF NOT EXISTS idx_game_scores_timestamp ON game_scores(timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_user_rank_total_points ON user_rank(total_points DESC);
CREATE INDEX IF NOT EXISTS idx_user_rank_rank ON user_rank(rank);

CREATE INDEX IF NOT EXISTS idx_env_data_timestamp ON env_data(timestamp DESC);

-- ============================================
-- STEP 4: ENABLE ROW LEVEL SECURITY
-- ============================================

ALTER TABLE user_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE eco_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_rank ENABLE ROW LEVEL SECURITY;
ALTER TABLE env_data ENABLE ROW LEVEL SECURITY;

-- ============================================
-- STEP 5: DROP EXISTING POLICIES (to avoid conflicts)
-- ============================================

DROP POLICY IF EXISTS "Users can view their own uploads" ON user_uploads;
DROP POLICY IF EXISTS "Users can insert their own uploads" ON user_uploads;
DROP POLICY IF EXISTS "Admins can view all uploads" ON user_uploads;
DROP POLICY IF EXISTS "Admins can update upload status" ON user_uploads;

DROP POLICY IF EXISTS "Users can view their own activities" ON eco_activity;
DROP POLICY IF EXISTS "Users can insert their own activities" ON eco_activity;

DROP POLICY IF EXISTS "Users can view their own game scores" ON game_scores;
DROP POLICY IF EXISTS "Users can insert their own game scores" ON game_scores;

DROP POLICY IF EXISTS "Users can view all ranks" ON user_rank;
DROP POLICY IF EXISTS "Anyone can view env_data" ON env_data;

-- ============================================
-- STEP 6: CREATE RLS POLICIES
-- ============================================

-- RLS Policies for user_uploads
CREATE POLICY "Users can view their own uploads" ON user_uploads
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own uploads" ON user_uploads
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admins can view all uploads" ON user_uploads
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

CREATE POLICY "Admins can update upload status" ON user_uploads
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.users.id = auth.uid()
      AND auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  );

-- RLS Policies for eco_activity
CREATE POLICY "Users can view their own activities" ON eco_activity
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own activities" ON eco_activity
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- RLS Policies for game_scores
CREATE POLICY "Users can view their own game scores" ON game_scores
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own game scores" ON game_scores
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- RLS Policies for user_rank (read-only for users, can view all)
CREATE POLICY "Users can view all ranks" ON user_rank
  FOR SELECT USING (true);

-- RLS Policies for env_data (public read)
CREATE POLICY "Anyone can view env_data" ON env_data
  FOR SELECT USING (true);

-- ============================================
-- STEP 7: ENABLE REAL-TIME
-- ============================================

-- Enable real-time for all tables (with error handling)
DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE user_uploads;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE eco_activity;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE game_scores;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE user_rank;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

DO $$
BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE env_data;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- ============================================
-- STEP 8: CREATE FUNCTIONS
-- ============================================

-- Function to calculate points based on activity type and value
CREATE OR REPLACE FUNCTION calculate_activity_points(
  p_activity_type TEXT,
  p_value NUMERIC,
  p_unit TEXT
) RETURNS INTEGER AS $$
DECLARE
  points INTEGER := 0;
BEGIN
  -- Points calculation logic based on activity type
  CASE p_activity_type
    WHEN 'cycling' THEN
      points := FLOOR(p_value * 10); -- 10 points per km
    WHEN 'walking' THEN
      points := FLOOR(p_value * 5); -- 5 points per km
    WHEN 'public_transport' THEN
      points := FLOOR(p_value * 15); -- 15 points per trip
    WHEN 'recycling' THEN
      points := FLOOR(p_value * 20); -- 20 points per kg
    WHEN 'energy_saved' THEN
      points := FLOOR(p_value * 2); -- 2 points per kWh
    WHEN 'water_saved' THEN
      points := FLOOR(p_value * 1); -- 1 point per liter
    ELSE
      points := FLOOR(p_value * 5); -- Default 5 points per unit
  END CASE;
  
  RETURN GREATEST(points, 0); -- Ensure non-negative
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- Function to update user_rank.total_points when new rows are added
CREATE OR REPLACE FUNCTION update_user_rank()
RETURNS TRIGGER AS $$
DECLARE
  new_total_points INTEGER;
BEGIN
  -- Calculate total points from eco_activity and game_scores for the user
  SELECT COALESCE(
    (SELECT SUM(points_earned) FROM eco_activity WHERE user_id = NEW.user_id), 0
  ) + COALESCE(
    (SELECT SUM(points) FROM game_scores WHERE user_id = NEW.user_id), 0
  )
  INTO new_total_points;

  -- Update or insert user_rank (with updated_at)
  INSERT INTO user_rank (user_id, total_points, updated_at)
  VALUES (NEW.user_id, new_total_points, NOW())
  ON CONFLICT (user_id)
  DO UPDATE SET
    total_points = new_total_points,
    updated_at = NOW();

  -- Recalculate all ranks based on total_points
  WITH ranked_users AS (
    SELECT 
      user_id, 
      total_points,
      ROW_NUMBER() OVER (ORDER BY total_points DESC) as new_rank
    FROM user_rank
  )
  UPDATE user_rank ur
  SET rank = ru.new_rank
  FROM ranked_users ru
  WHERE ur.user_id = ru.user_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger function to auto-calculate points when eco_activity is inserted
CREATE OR REPLACE FUNCTION auto_calculate_activity_points()
RETURNS TRIGGER AS $$
BEGIN
  NEW.points_earned := calculate_activity_points(
    NEW.activity_type,
    NEW.value,
    NEW.unit
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================
-- STEP 9: CREATE TRIGGERS
-- ============================================

-- Drop existing triggers if they exist
DROP TRIGGER IF EXISTS trigger_auto_calculate_activity_points ON eco_activity;
DROP TRIGGER IF EXISTS trigger_update_rank_on_activity ON eco_activity;
DROP TRIGGER IF EXISTS trigger_update_rank_on_game_score ON game_scores;

-- Create triggers
CREATE TRIGGER trigger_auto_calculate_activity_points
  BEFORE INSERT ON eco_activity
  FOR EACH ROW
  EXECUTE FUNCTION auto_calculate_activity_points();

CREATE TRIGGER trigger_update_rank_on_activity
  AFTER INSERT OR UPDATE ON eco_activity
  FOR EACH ROW
  EXECUTE FUNCTION update_user_rank();

CREATE TRIGGER trigger_update_rank_on_game_score
  AFTER INSERT OR UPDATE ON game_scores
  FOR EACH ROW
  EXECUTE FUNCTION update_user_rank();

-- ============================================
-- SETUP COMPLETE!
-- ============================================
-- All tables, triggers, and policies are now created.
-- 
-- To verify, run:
-- SELECT table_name FROM information_schema.tables 
-- WHERE table_schema = 'public' 
-- AND table_name IN ('user_uploads', 'eco_activity', 'game_scores', 'user_rank', 'env_data');
-- ============================================

