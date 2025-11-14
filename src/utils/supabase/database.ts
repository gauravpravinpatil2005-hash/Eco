// Database utility functions for Supabase backend
import { createClient } from './client';

export interface UserUpload {
  id: string;
  user_id: string;
  title: string;
  file_url: string;
  type: string;
  created_at: string;
  status: 'pending' | 'approved' | 'rejected';
  verified_by?: string;
  verified_at?: string;
  location?: string;
}

export interface EcoActivity {
  id: string;
  user_id: string;
  activity_type: string;
  value: number;
  unit: string;
  timestamp: string;
  points_earned: number;
}

export interface GameScore {
  id: string;
  user_id: string;
  score: number;
  points: number;
  timestamp: string;
  game_type?: string;
}

export interface UserRank {
  user_id: string;
  total_points: number;
  rank: number | null;
  updated_at: string;
}

export interface EnvData {
  id: string;
  aqi: number | null;
  temperature: number | null;
  wind_speed: number | null;
  humidity: number | null;
  timestamp: string;
  location?: string;
}

// User Uploads Functions
export async function createUserUpload(upload: Omit<UserUpload, 'id' | 'created_at' | 'status'>) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('user_uploads')
    .insert([{
      user_id: upload.user_id,
      title: upload.title,
      file_url: upload.file_url,
      type: upload.type,
      location: upload.location || null,
    }])
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function getUserUploads(userId?: string) {
  const supabase = createClient();
  const query = supabase.from('user_uploads').select('*').order('created_at', { ascending: false });
  
  if (userId) {
    query.eq('user_id', userId);
  }
  
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function updateUploadStatus(uploadId: string, status: 'approved' | 'rejected', verifiedBy: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('user_uploads')
    .update({ 
      status, 
      verified_by: verifiedBy,
      verified_at: new Date().toISOString()
    })
    .eq('id', uploadId)
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

// Eco Activity Functions
export async function createEcoActivity(activity: Omit<EcoActivity, 'id' | 'timestamp' | 'points_earned'>) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('eco_activity')
    .insert([activity])
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function getUserActivities(userId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('eco_activity')
    .select('*')
    .eq('user_id', userId)
    .order('timestamp', { ascending: false });
  
  if (error) throw error;
  return data;
}

// Game Scores Functions
export async function createGameScore(score: Omit<GameScore, 'id' | 'timestamp'>) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('game_scores')
    .insert([score])
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function getUserGameScores(userId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('game_scores')
    .select('*')
    .eq('user_id', userId)
    .order('timestamp', { ascending: false });
  
  if (error) throw error;
  return data;
}

// User Rank Functions
export async function getUserRank(userId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('user_rank')
    .select('*')
    .eq('user_id', userId)
    .single();
  
  if (error) throw error;
  return data;
}

export async function getLeaderboard(limit: number = 100) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('user_rank')
    .select('*')
    .order('total_points', { ascending: false })
    .limit(limit);
  
  if (error) throw error;
  return data;
}

// Environment Data Functions
export async function getLatestEnvData() {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('env_data')
    .select('*')
    .order('timestamp', { ascending: false })
    .limit(1)
    .single();
  
  if (error) throw error;
  return data;
}

export async function getEnvDataHistory(limit: number = 100) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('env_data')
    .select('*')
    .order('timestamp', { ascending: false })
    .limit(limit);
  
  if (error) throw error;
  return data;
}

// Real-time subscription helpers
export function subscribeToUserUploads(callback: (payload: any) => void) {
  const supabase = createClient();
  return supabase
    .channel('user_uploads_changes')
    .on('postgres_changes', 
      { event: '*', schema: 'public', table: 'user_uploads' },
      callback
    )
    .subscribe();
}

export function subscribeToEcoActivity(callback: (payload: any) => void) {
  const supabase = createClient();
  return supabase
    .channel('eco_activity_changes')
    .on('postgres_changes', 
      { event: '*', schema: 'public', table: 'eco_activity' },
      callback
    )
    .subscribe();
}

export function subscribeToGameScores(callback: (payload: any) => void) {
  const supabase = createClient();
  return supabase
    .channel('game_scores_changes')
    .on('postgres_changes', 
      { event: '*', schema: 'public', table: 'game_scores' },
      callback
    )
    .subscribe();
}

export function subscribeToUserRank(callback: (payload: any) => void) {
  const supabase = createClient();
  return supabase
    .channel('user_rank_changes')
    .on('postgres_changes', 
      { event: '*', schema: 'public', table: 'user_rank' },
      callback
    )
    .subscribe();
}

export function subscribeToEnvData(callback: (payload: any) => void) {
  const supabase = createClient();
  return supabase
    .channel('env_data_changes')
    .on('postgres_changes', 
      { event: '*', schema: 'public', table: 'env_data' },
      callback
    )
    .subscribe();
}

