-- ============================================
-- VERIFY TABLES EXIST
-- ============================================
-- Run this to check if all tables were created successfully
-- ============================================

-- Check if all tables exist
SELECT 
  table_name,
  CASE 
    WHEN table_name IN ('user_uploads', 'eco_activity', 'game_scores', 'user_rank', 'env_data') 
    THEN '✅ EXISTS' 
    ELSE '❌ MISSING' 
  END as status
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name IN ('user_uploads', 'eco_activity', 'game_scores', 'user_rank', 'env_data')
ORDER BY table_name;

-- Check if triggers exist
SELECT 
  trigger_name,
  event_object_table,
  CASE 
    WHEN trigger_name IN (
      'trigger_auto_calculate_activity_points',
      'trigger_update_rank_on_activity',
      'trigger_update_rank_on_game_score'
    ) 
    THEN '✅ EXISTS' 
    ELSE '❌ MISSING' 
  END as status
FROM information_schema.triggers 
WHERE trigger_schema = 'public'
AND trigger_name IN (
  'trigger_auto_calculate_activity_points',
  'trigger_update_rank_on_activity',
  'trigger_update_rank_on_game_score'
)
ORDER BY trigger_name;

-- Check if functions exist
SELECT 
  proname as function_name,
  CASE 
    WHEN proname IN (
      'calculate_activity_points',
      'update_user_rank',
      'auto_calculate_activity_points'
    ) 
    THEN '✅ EXISTS' 
    ELSE '❌ MISSING' 
  END as status
FROM pg_proc 
WHERE proname IN (
  'calculate_activity_points',
  'update_user_rank',
  'auto_calculate_activity_points'
)
ORDER BY proname;

-- Check RLS policies
SELECT 
  schemaname,
  tablename,
  policyname,
  CASE 
    WHEN policyname IS NOT NULL 
    THEN '✅ EXISTS' 
    ELSE '❌ MISSING' 
  END as status
FROM pg_policies 
WHERE schemaname = 'public'
AND tablename IN ('user_uploads', 'eco_activity', 'game_scores', 'user_rank', 'env_data')
ORDER BY tablename, policyname;

