import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "npm:@supabase/supabase-js";
import * as kv from "./kv_store.tsx";

const app = new Hono();

// Enable logger
app.use('*', logger(console.log));

// Enable CORS for all routes and methods
app.use(
  "/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

// Health check endpoint
app.get("/make-server-86043ce1/health", (c) => {
  return c.json({ status: "ok" });
});

// ============= AUTHENTICATION ROUTES =============

// Sign up new user
app.post("/make-server-86043ce1/auth/signup", async (c) => {
  try {
    const { email, password, name } = await c.req.json();
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Create user with auto-confirmed email
    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name },
      // Automatically confirm the user's email since an email server hasn't been configured.
      email_confirm: true
    });

    if (error) {
      console.log(`Error creating user during signup: ${error.message}`);
      return c.json({ error: error.message }, 400);
    }

    // Initialize user profile data
    const userId = data.user.id;
    await kv.set(`user:${userId}:profile`, {
      id: userId,
      name,
      email,
      ecoScore: 0,
      level: 1,
      points: 0,
      streak: 0,
      co2Saved: 0,
      weeklyPoints: 0,
      activities: 0,
      joinedDate: new Date().toISOString(),
      avatar: `https://api.dicebear.com/7.x/avataaars/svg?seed=${name}`,
    });

    return c.json({ 
      success: true, 
      user: data.user,
      message: "Account created successfully!" 
    });
  } catch (error) {
    console.log(`Server error during signup: ${error}`);
    return c.json({ error: "Failed to create account" }, 500);
  }
});

// Sign in user
app.post("/make-server-86043ce1/auth/signin", async (c) => {
  try {
    const { email, password } = await c.req.json();
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
    );

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      console.log(`Error signing in user: ${error.message}`);
      // Provide more helpful error messages
      if (error.message.includes('Invalid login credentials')) {
        return c.json({ 
          error: "Invalid email or password. Please check your credentials or sign up for a new account." 
        }, 400);
      }
      return c.json({ error: error.message }, 400);
    }

    // Check if user is admin
    const profile = await kv.get(`user:${data.user.id}:profile`);
    const isAdmin = profile?.role === 'admin';

    return c.json({ 
      success: true, 
      session: data.session,
      user: data.user,
      isAdmin
    });
  } catch (error) {
    console.log(`Server error during signin: ${error}`);
    return c.json({ error: "Failed to sign in" }, 500);
  }
});

// ============= USER PROFILE ROUTES =============

// Get user profile
app.get("/make-server-86043ce1/user/profile", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const profile = await kv.get(`user:${user.id}:profile`);
    
    if (!profile) {
      return c.json({ error: 'Profile not found' }, 404);
    }

    return c.json({ 
      profile,
      isAdmin: profile.role === 'admin'
    });
  } catch (error) {
    console.log(`Error fetching user profile: ${error}`);
    return c.json({ error: "Failed to fetch profile" }, 500);
  }
});

// Update user profile
app.put("/make-server-86043ce1/user/profile", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const updates = await c.req.json();
    const currentProfile = await kv.get(`user:${user.id}:profile`) || {};
    
    const updatedProfile = { ...currentProfile, ...updates };
    await kv.set(`user:${user.id}:profile`, updatedProfile);

    return c.json({ success: true, profile: updatedProfile });
  } catch (error) {
    console.log(`Error updating user profile: ${error}`);
    return c.json({ error: "Failed to update profile" }, 500);
  }
});

// ============= ACTIVITIES ROUTES =============

// Create activity (auto-saved to database, points auto-calculated by trigger)
app.post("/make-server-86043ce1/activities", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const activityData = await c.req.json();
    
    // Insert into eco_activity table (points will be auto-calculated by trigger)
    const { data: activity, error: insertError } = await supabase
      .from('eco_activity')
      .insert([{
        user_id: user.id,
        activity_type: activityData.activity_type,
        value: activityData.value,
        unit: activityData.unit,
      }])
      .select()
      .single();

    if (insertError) {
      console.log(`Error creating activity: ${insertError.message}`);
      return c.json({ error: insertError.message }, 500);
    }

    // Get updated user rank (auto-updated by trigger)
    const { data: userRank } = await supabase
      .from('user_rank')
      .select('*')
      .eq('user_id', user.id)
      .single();

    return c.json({ 
      success: true, 
      activity,
      userRank: userRank || { total_points: 0, rank: null }
    });
  } catch (error) {
    console.log(`Error creating activity: ${error}`);
    return c.json({ error: "Failed to create activity" }, 500);
  }
});

// Get user activities
app.get("/make-server-86043ce1/activities", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const { data: activities, error: fetchError } = await supabase
      .from('eco_activity')
      .select('*')
      .eq('user_id', user.id)
      .order('timestamp', { ascending: false });

    if (fetchError) {
      console.log(`Error fetching activities: ${fetchError.message}`);
      return c.json({ error: fetchError.message }, 500);
    }

    return c.json({ activities: activities || [] });
  } catch (error) {
    console.log(`Error fetching activities: ${error}`);
    return c.json({ error: "Failed to fetch activities" }, 500);
  }
});

// ============= GAME SCORES ROUTES =============

// Create game score (auto-saved to database, points auto-update user_rank)
app.post("/make-server-86043ce1/game-scores", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const scoreData = await c.req.json();
    
    // Auto-save game score (points auto-update user_rank via trigger)
    const { data: gameScore, error: insertError } = await supabase
      .from('game_scores')
      .insert([{
        user_id: user.id,
        score: scoreData.score,
        points: scoreData.points || 0,
        game_type: scoreData.game_type,
      }])
      .select()
      .single();

    if (insertError) {
      console.log(`Error creating game score: ${insertError.message}`);
      return c.json({ error: insertError.message }, 500);
    }

    // Get updated user rank (auto-updated by trigger)
    const { data: userRank } = await supabase
      .from('user_rank')
      .select('*')
      .eq('user_id', user.id)
      .single();

    return c.json({ 
      success: true, 
      gameScore,
      userRank: userRank || { total_points: 0, rank: null }
    });
  } catch (error) {
    console.log(`Error creating game score: ${error}`);
    return c.json({ error: "Failed to create game score" }, 500);
  }
});

// Get user game scores
app.get("/make-server-86043ce1/game-scores", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const { data: gameScores, error: fetchError } = await supabase
      .from('game_scores')
      .select('*')
      .eq('user_id', user.id)
      .order('timestamp', { ascending: false });

    if (fetchError) {
      console.log(`Error fetching game scores: ${fetchError.message}`);
      return c.json({ error: fetchError.message }, 500);
    }

    return c.json({ gameScores: gameScores || [] });
  } catch (error) {
    console.log(`Error fetching game scores: ${error}`);
    return c.json({ error: "Failed to fetch game scores" }, 500);
  }
});

// ============= LEADERBOARD ROUTES =============

// Get leaderboard (from user_rank table)
app.get("/make-server-86043ce1/leaderboard", async (c) => {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    
    const { data: leaderboard, error: fetchError } = await supabase
      .from('user_rank')
      .select('*')
      .order('total_points', { ascending: false })
      .limit(100);

    if (fetchError) {
      console.log(`Error fetching leaderboard: ${fetchError.message}`);
      return c.json({ error: fetchError.message }, 500);
    }

    return c.json({ leaderboard: leaderboard || [] });
  } catch (error) {
    console.log(`Error fetching leaderboard: ${error}`);
    return c.json({ error: "Failed to fetch leaderboard" }, 500);
  }
});

// ============= UPLOADS ROUTES =============

// Create upload (proof of eco-activity) - auto-saved to database
app.post("/make-server-86043ce1/uploads", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const uploadData = await c.req.json();
    
    // Auto-save to database with pending status (including location)
    const { data: upload, error: insertError } = await supabase
      .from('user_uploads')
      .insert([{
        user_id: user.id,
        title: uploadData.title,
        file_url: uploadData.file_url,
        type: uploadData.type,
        status: 'pending',
        location: uploadData.location || null,
      }])
      .select()
      .single();

    if (insertError) {
      console.log(`Error creating upload: ${insertError.message}`);
      return c.json({ error: insertError.message }, 500);
    }

    return c.json({ success: true, upload });
  } catch (error) {
    console.log(`Error creating upload: ${error}`);
    return c.json({ error: "Failed to create upload" }, 500);
  }
});

// Get user uploads (or all uploads if admin)
app.get("/make-server-86043ce1/uploads", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    // Check if user is admin
    const { data: userData } = await supabase.auth.getUser(accessToken);
    const isAdmin = userData.user?.user_metadata?.role === 'admin';

    let uploads;
    if (isAdmin) {
      // Admins can see all uploads - use service role to bypass RLS
      const { data, error: fetchError } = await supabase
        .from('user_uploads')
        .select('*')
        .order('created_at', { ascending: false });
      
      if (fetchError) {
        console.log(`Error fetching uploads for admin: ${fetchError.message}`);
        throw fetchError;
      }
      uploads = data || [];
      
      // Fetch user information for each upload
      if (uploads.length > 0) {
        const userIds = [...new Set(uploads.map((u: any) => u.user_id))];
        const { data: usersData } = await supabase.auth.admin.listUsers();
        
        uploads = uploads.map((upload: any) => {
          const uploadUser = usersData?.users?.find((u: any) => u.id === upload.user_id);
          return {
            ...upload,
            userName: uploadUser?.user_metadata?.name || uploadUser?.email?.split('@')[0] || 'User',
            userEmail: uploadUser?.email || 'user@example.com',
          };
        });
      }
    } else {
      // Regular users see only their uploads
      const { data, error: fetchError } = await supabase
        .from('user_uploads')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });
      
      if (fetchError) {
        console.log(`Error fetching uploads for user: ${fetchError.message}`);
        throw fetchError;
      }
      uploads = data || [];
    }

    return c.json({ uploads: uploads || [], isAdmin });
  } catch (error) {
    console.log(`Error fetching uploads: ${error}`);
    return c.json({ error: "Failed to fetch uploads" }, 500);
  }
});

// Update upload status (admin only) - admin verifies uploads
app.put("/make-server-86043ce1/uploads/:uploadId", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    // Check if user is admin
    const { data: userData } = await supabase.auth.getUser(accessToken);
    if (userData.user?.user_metadata?.role !== 'admin') {
      return c.json({ error: 'Admin access required' }, 403);
    }

    const uploadId = c.req.param('uploadId');
    const updateData = await c.req.json();
    
    // Update upload status (admin verification)
    const { data: upload, error: fetchError } = await supabase
      .from('user_uploads')
      .select('*')
      .eq('id', uploadId)
      .single();
    
    if (fetchError || !upload) {
      return c.json({ error: 'Upload not found' }, 404);
    }

    const { data: updatedUpload, error: updateError } = await supabase
      .from('user_uploads')
      .update({
        status: updateData.status === 'approved' ? 'approved' : updateData.status === 'rejected' ? 'rejected' : 'pending',
        verified_by: user.id,
        verified_at: new Date().toISOString(),
      })
      .eq('id', uploadId)
      .select()
      .single();

    if (updateError) {
      console.log(`Error updating upload: ${updateError.message}`);
      return c.json({ error: updateError.message }, 500);
    }

    // Note: Points from approved uploads can be handled via a separate activity entry
    // or through a trigger if needed. For now, admin verification just updates status.

    return c.json({ success: true, upload: updatedUpload });
  } catch (error) {
    console.log(`Error updating upload: ${error}`);
    return c.json({ error: "Failed to update upload" }, 500);
  }
});

// ============= ENVIRONMENTAL DATA ROUTES =============

// Get latest environmental data
app.get("/make-server-86043ce1/env-data", async (c) => {
  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    
    const { data: envData, error: fetchError } = await supabase
      .from('env_data')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(1)
      .single();

    if (fetchError && fetchError.code !== 'PGRST116') { // PGRST116 = no rows returned
      console.log(`Error fetching env data: ${fetchError.message}`);
      return c.json({ error: fetchError.message }, 500);
    }

    return c.json({ envData: envData || null });
  } catch (error) {
    console.log(`Error fetching env data: ${error}`);
    return c.json({ error: "Failed to fetch environmental data" }, 500);
  }
});

// Get environmental data history
app.get("/make-server-86043ce1/env-data/history", async (c) => {
  try {
    const limit = parseInt(c.req.query('limit') || '100');
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );
    
    const { data: envDataHistory, error: fetchError } = await supabase
      .from('env_data')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(limit);

    if (fetchError) {
      console.log(`Error fetching env data history: ${fetchError.message}`);
      return c.json({ error: fetchError.message }, 500);
    }

    return c.json({ envDataHistory: envDataHistory || [] });
  } catch (error) {
    console.log(`Error fetching env data history: ${error}`);
    return c.json({ error: "Failed to fetch environmental data history" }, 500);
  }
});

// ============= NGO EVENTS ROUTES =============

// Get all events
app.get("/make-server-86043ce1/events", async (c) => {
  try {
    const events = await kv.getByPrefix('event:');
    
    events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    return c.json({ events });
  } catch (error) {
    console.log(`Error fetching events: ${error}`);
    return c.json({ error: "Failed to fetch events" }, 500);
  }
});

// Join event
app.post("/make-server-86043ce1/events/:eventId/join", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const eventId = c.req.param('eventId');
    const participationId = `event_participation:${user.id}:${eventId}`;
    
    await kv.set(participationId, {
      userId: user.id,
      eventId,
      joinedAt: new Date().toISOString(),
    });

    return c.json({ success: true, message: 'Successfully joined event!' });
  } catch (error) {
    console.log(`Error joining event: ${error}`);
    return c.json({ error: "Failed to join event" }, 500);
  }
});

// ============= COMMUNITY ROUTES =============

// Create community post
app.post("/make-server-86043ce1/community/posts", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const postData = await c.req.json();
    const postId = `post:${Date.now()}`;
    
    const profile = await kv.get(`user:${user.id}:profile`);
    
    const post = {
      ...postData,
      id: postId,
      userId: user.id,
      userName: profile?.name || 'Unknown User',
      userAvatar: profile?.avatar || '',
      createdAt: new Date().toISOString(),
      likes: 0,
      comments: 0,
    };

    await kv.set(postId, post);

    return c.json({ success: true, post });
  } catch (error) {
    console.log(`Error creating community post: ${error}`);
    return c.json({ error: "Failed to create post" }, 500);
  }
});

// Get community posts
app.get("/make-server-86043ce1/community/posts", async (c) => {
  try {
    const posts = await kv.getByPrefix('post:');
    
    posts.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    return c.json({ posts });
  } catch (error) {
    console.log(`Error fetching community posts: ${error}`);
    return c.json({ error: "Failed to fetch posts" }, 500);
  }
});

// Like a post
app.post("/make-server-86043ce1/community/posts/:postId/like", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const postId = c.req.param('postId');
    const post = await kv.get(postId);
    
    if (!post) {
      return c.json({ error: 'Post not found' }, 404);
    }

    const updatedPost = {
      ...post,
      likes: (post.likes || 0) + 1,
    };

    await kv.set(postId, updatedPost);

    return c.json({ success: true, post: updatedPost });
  } catch (error) {
    console.log(`Error liking post: ${error}`);
    return c.json({ error: "Failed to like post" }, 500);
  }
});

// ============= BADGES ROUTES =============

// Get user badges
app.get("/make-server-86043ce1/badges", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const userBadges = await kv.getByPrefix(`badge:${user.id}:`);

    return c.json({ badges: userBadges });
  } catch (error) {
    console.log(`Error fetching badges: ${error}`);
    return c.json({ error: "Failed to fetch badges" }, 500);
  }
});

// Award badge to user
app.post("/make-server-86043ce1/badges/award", async (c) => {
  try {
    const accessToken = c.req.header('Authorization')?.split(' ')[1];
    
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: { user }, error } = await supabase.auth.getUser(accessToken);
    
    if (!user?.id || error) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const badgeData = await c.req.json();
    const badgeId = `badge:${user.id}:${badgeData.type}`;
    
    const badge = {
      ...badgeData,
      id: badgeId,
      userId: user.id,
      earnedAt: new Date().toISOString(),
    };

    await kv.set(badgeId, badge);

    return c.json({ success: true, badge });
  } catch (error) {
    console.log(`Error awarding badge: ${error}`);
    return c.json({ error: "Failed to award badge" }, 500);
  }
});

// Initialize some demo events if none exist
async function initializeDemoData() {
  const existingEvents = await kv.getByPrefix('event:');
  
  if (existingEvents.length === 0) {
    const demoEvents = [
      {
        id: 'event:1',
        title: 'Beach Cleanup Drive',
        organizer: 'Ocean Guardians NGO',
        date: '2025-11-15',
        time: '9:00 AM - 12:00 PM',
        location: 'Marina Beach',
        description: 'Join us for a community beach cleanup event!',
        points: 150,
        participants: 45,
        maxParticipants: 100,
        image: 'https://images.unsplash.com/photo-1618477461853-cf6ed80faba5',
        category: 'cleanup',
      },
      {
        id: 'event:2',
        title: 'Tree Planting Campaign',
        organizer: 'Green Earth Foundation',
        date: '2025-11-20',
        time: '7:00 AM - 11:00 AM',
        location: 'City Park',
        description: 'Plant 500 trees and make a difference!',
        points: 200,
        participants: 78,
        maxParticipants: 150,
        image: 'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09',
        category: 'planting',
      },
    ];

    for (const event of demoEvents) {
      await kv.set(event.id, event);
    }
  }
}

// Initialize demo data on server start
initializeDemoData().catch(console.error);

Deno.serve(app.fetch);
