// Supabase Edge Function for auto-saving user uploads, activities, and game scores
// This can be called from the frontend or used as a webhook

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

serve(async (req) => {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    // Get auth token from request
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    const body = await req.json();
    const { type, data: payload } = body;
    
    let result;
    
    switch (type) {
      case 'upload':
        // Auto-save user upload
        const { data: uploadData, error: uploadError } = await supabase
          .from('user_uploads')
          .insert([{
            user_id: user.id,
            title: payload.title,
            file_url: payload.file_url,
            type: payload.type,
            status: 'pending',
          }])
          .select()
          .single();
        
        if (uploadError) throw uploadError;
        result = uploadData;
        break;
        
      case 'activity':
        // Auto-save eco activity (points will be auto-calculated by trigger)
        const { data: activityData, error: activityError } = await supabase
          .from('eco_activity')
          .insert([{
            user_id: user.id,
            activity_type: payload.activity_type,
            value: payload.value,
            unit: payload.unit,
          }])
          .select()
          .single();
        
        if (activityError) throw activityError;
        result = activityData;
        break;
        
      case 'game_score':
        // Auto-save game score
        const { data: scoreData, error: scoreError } = await supabase
          .from('game_scores')
          .insert([{
            user_id: user.id,
            score: payload.score,
            points: payload.points || 0,
            game_type: payload.game_type,
          }])
          .select()
          .single();
        
        if (scoreError) throw scoreError;
        result = scoreData;
        break;
        
      default:
        return new Response(
          JSON.stringify({ error: 'Invalid type. Must be: upload, activity, or game_score' }),
          { status: 400, headers: { 'Content-Type': 'application/json' } }
        );
    }
    
    return new Response(
      JSON.stringify({ success: true, data: result }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in auto-save function:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});

