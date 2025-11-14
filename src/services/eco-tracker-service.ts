// Eco Tracker Service - Connects frontend to Supabase backend
// This service layer handles all database operations without changing the UI

import { createClient } from '../utils/supabase/client';
import { 
  createEcoActivity, 
  getUserActivities,
  createGameScore,
  getUserGameScores,
  createUserUpload,
  getUserUploads,
  getUserRank,
  getLeaderboard,
  getLatestEnvData,
  subscribeToUserRank,
  subscribeToEcoActivity,
  subscribeToGameScores,
  subscribeToUserUploads,
  subscribeToEnvData
} from '../utils/supabase/database';

// Activity types mapping
const ACTIVITY_TYPE_MAP: Record<string, string> = {
  'walking': 'walking',
  'running': 'cycling', // Map running to cycling for points calculation
  'cycling': 'cycling',
  'hiking': 'walking',
  'skating': 'cycling',
  'scooter': 'cycling',
  'recycling': 'recycling',
  'tree_planting': 'recycling', // Map to recycling for points
  'water_conservation': 'water_saved',
  'energy_saving': 'energy_saved',
  'public_transport': 'public_transport',
};

// Save activity to database (auto-calculates points)
export async function saveActivity(
  userId: string,
  activityType: string,
  value: number,
  unit: string
) {
  try {
    const mappedType = ACTIVITY_TYPE_MAP[activityType] || activityType;
    const activity = await createEcoActivity({
      user_id: userId,
      activity_type: mappedType,
      value: value,
      unit: unit,
    });
    return activity;
  } catch (error) {
    console.error('Error saving activity:', error);
    throw error;
  }
}

// Save game score to database (auto-updates user_rank)
export async function saveGameScore(
  userId: string,
  score: number,
  points: number,
  gameType?: string
) {
  try {
    const gameScore = await createGameScore({
      user_id: userId,
      score: score,
      points: points,
      game_type: gameType,
    });
    return gameScore;
  } catch (error) {
    console.error('Error saving game score:', error);
    throw error;
  }
}

// Save user upload to database (status: pending, admin verifies)
export async function saveUserUpload(
  userId: string,
  title: string,
  fileUrl: string,
  type: string,
  location?: string
) {
  try {
    const upload = await createUserUpload({
      user_id: userId,
      title: title,
      file_url: fileUrl,
      type: type,
      location: location || null,
    });
    return upload;
  } catch (error) {
    console.error('Error saving upload:', error);
    throw error;
  }
}

// Get user's total points from user_rank table
export async function getUserPoints(userId: string): Promise<number> {
  try {
    const rank = await getUserRank(userId);
    return rank?.total_points || 0;
  } catch (error) {
    console.error('Error fetching user points:', error);
    return 0;
  }
}

// Get user activities
export async function fetchUserActivities(userId: string) {
  try {
    const activities = await getUserActivities(userId);
    return activities;
  } catch (error) {
    console.error('Error fetching activities:', error);
    return [];
  }
}

// Get user game scores
export async function fetchUserGameScores(userId: string) {
  try {
    const scores = await getUserGameScores(userId);
    return scores;
  } catch (error) {
    console.error('Error fetching game scores:', error);
    return [];
  }
}

// Get user uploads
export async function fetchUserUploads(userId: string) {
  try {
    const uploads = await getUserUploads(userId);
    return uploads;
  } catch (error) {
    console.error('Error fetching uploads:', error);
    return [];
  }
}

// Get leaderboard
export async function fetchLeaderboard(limit: number = 100) {
  try {
    const leaderboard = await getLeaderboard(limit);
    return leaderboard;
  } catch (error) {
    console.error('Error fetching leaderboard:', error);
    return [];
  }
}

// Get latest environmental data
export async function fetchEnvironmentalData() {
  try {
    const envData = await getLatestEnvData();
    return envData;
  } catch (error) {
    console.error('Error fetching environmental data:', error);
    return null;
  }
}

// Real-time subscription helpers
export function subscribeToUserPoints(
  userId: string,
  callback: (points: number) => void
) {
  return subscribeToUserRank((payload) => {
    if (payload.new?.user_id === userId || payload.old?.user_id === userId) {
      const newPoints = payload.new?.total_points || 0;
      callback(newPoints);
    }
  });
}

export function subscribeToActivities(
  userId: string,
  callback: (activity: any) => void
) {
  return subscribeToEcoActivity((payload) => {
    if (payload.new?.user_id === userId) {
      callback(payload.new);
    }
  });
}

export function subscribeToGameScoresRealtime(
  userId: string,
  callback: (score: any) => void
) {
  return subscribeToGameScores((payload) => {
    if (payload.new?.user_id === userId) {
      callback(payload.new);
    }
  });
}

export function subscribeToUploadsRealtime(
  userId: string,
  callback: (upload: any) => void
) {
  return subscribeToUserUploads((payload) => {
    if (payload.new?.user_id === userId) {
      callback(payload.new);
    }
  });
}

export function subscribeToEnvDataRealtime(
  callback: (envData: any) => void
) {
  return subscribeToEnvData((payload) => {
    if (payload.new) {
      callback(payload.new);
    }
  });
}

