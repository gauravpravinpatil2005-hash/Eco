-- Create user_uploads table
CREATE TABLE IF NOT EXISTS user_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_url TEXT NOT NULL,
  type TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  verified_by UUID REFERENCES auth.users(id),
  verified_at TIMESTAMPTZ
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

-- Create game_scores table
CREATE TABLE IF NOT EXISTS game_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  game_type TEXT
);

-- Create user_rank table
CREATE TABLE IF NOT EXISTS user_rank (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  total_points INTEGER NOT NULL DEFAULT 0,
  rank INTEGER,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Create env_data table
CREATE TABLE IF NOT EXISTS env_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aqi INTEGER,
  temperature NUMERIC,
  wind_speed NUMERIC,
  humidity NUMERIC,
  timestamp TIMESTAMPTZ DEFAULT NOW(),
  location TEXT
);

-- Create indexes for better query performance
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

-- Enable Row Level Security
ALTER TABLE user_uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE eco_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE game_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_rank ENABLE ROW LEVEL SECURITY;
ALTER TABLE env_data ENABLE ROW LEVEL SECURITY;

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

-- Enable real-time for all tables
ALTER PUBLICATION supabase_realtime ADD TABLE user_uploads;
ALTER PUBLICATION supabase_realtime ADD TABLE eco_activity;
ALTER PUBLICATION supabase_realtime ADD TABLE game_scores;
ALTER PUBLICATION supabase_realtime ADD TABLE user_rank;
ALTER PUBLICATION supabase_realtime ADD TABLE env_data;

