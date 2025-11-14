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

-- Function to update user_rank when points change
CREATE OR REPLACE FUNCTION update_user_rank()
RETURNS TRIGGER AS $$
DECLARE
  new_total_points INTEGER;
  new_rank INTEGER;
BEGIN
  -- Calculate total points from eco_activity and game_scores
  SELECT COALESCE(SUM(points_earned), 0) + COALESCE(SUM(points), 0)
  INTO new_total_points
  FROM (
    SELECT points_earned as points FROM eco_activity WHERE user_id = NEW.user_id
    UNION ALL
    SELECT points FROM game_scores WHERE user_id = NEW.user_id
  ) combined_points;

  -- Update or insert user_rank
  INSERT INTO user_rank (user_id, total_points, updated_at)
  VALUES (NEW.user_id, new_total_points, NOW())
  ON CONFLICT (user_id)
  DO UPDATE SET
    total_points = new_total_points,
    updated_at = NOW();

  -- Recalculate all ranks
  WITH ranked_users AS (
    SELECT user_id, total_points,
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

-- Trigger to auto-calculate points when eco_activity is inserted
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

CREATE TRIGGER trigger_auto_calculate_activity_points
  BEFORE INSERT ON eco_activity
  FOR EACH ROW
  EXECUTE FUNCTION auto_calculate_activity_points();

-- Trigger to update user_rank when eco_activity is inserted/updated
CREATE TRIGGER trigger_update_rank_on_activity
  AFTER INSERT OR UPDATE ON eco_activity
  FOR EACH ROW
  EXECUTE FUNCTION update_user_rank();

-- Trigger to update user_rank when game_scores is inserted/updated
CREATE TRIGGER trigger_update_rank_on_game_score
  AFTER INSERT OR UPDATE ON game_scores
  FOR EACH ROW
  EXECUTE FUNCTION update_user_rank();

-- Function to initialize user_rank on first activity/game
CREATE OR REPLACE FUNCTION initialize_user_rank(p_user_id UUID)
RETURNS VOID AS $$
BEGIN
  INSERT INTO user_rank (user_id, total_points, rank)
  VALUES (p_user_id, 0, NULL)
  ON CONFLICT (user_id) DO NOTHING;
END;
$$ LANGUAGE plpgsql;

