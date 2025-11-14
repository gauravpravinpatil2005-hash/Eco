-- Add location column to user_uploads table if it doesn't exist
-- Run this if you already ran COMPLETE_SETUP.sql without location column

ALTER TABLE user_uploads 
ADD COLUMN IF NOT EXISTS location TEXT;


