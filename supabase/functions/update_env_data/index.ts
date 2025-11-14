// Supabase Edge Function: update_env_data
// Fetches environmental data from OpenWeatherMap API and stores it in env_data table
// Should be called every 10 minutes via cron job

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const OPENWEATHER_API_KEY = Deno.env.get('OPENWEATHER_API_KEY') || '';
const DEFAULT_LAT = 40.7128; // New York (default location)
const DEFAULT_LON = -74.0060;

interface EnvDataResponse {
  aqi: number | null;
  temperature: number | null;
  wind_speed: number | null;
  humidity: number | null;
}

async function fetchFromOpenWeather(lat: number, lon: number): Promise<EnvDataResponse> {
  if (!OPENWEATHER_API_KEY) {
    console.error('OPENWEATHER_API_KEY not configured');
    return { aqi: null, temperature: null, wind_speed: null, humidity: null };
  }

  try {
    // Fetch current weather data
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
    const weatherResponse = await fetch(weatherUrl);
    
    if (!weatherResponse.ok) {
      throw new Error(`OpenWeather API error: ${weatherResponse.status} ${weatherResponse.statusText}`);
    }
    
    const weatherData = await weatherResponse.json();
    
    // Fetch air pollution data for AQI
    const airPollutionUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}`;
    const airPollutionResponse = await fetch(airPollutionUrl);
    
    let aqi = null;
    if (airPollutionResponse.ok) {
      const airData = await airPollutionResponse.json();
      // OpenWeather provides AQI on a scale of 1-5, convert to standard AQI (0-500)
      const aqiValue = airData.list?.[0]?.main?.aqi || null;
      if (aqiValue !== null) {
        // Convert 1-5 scale to approximate 0-500 scale
        // 1 = Good (0-50), 2 = Fair (51-100), 3 = Moderate (101-150), 4 = Poor (151-200), 5 = Very Poor (201-500)
        aqi = Math.round((aqiValue / 5) * 500);
      }
    }
    
    return {
      aqi,
      temperature: weatherData.main?.temp || null,
      wind_speed: weatherData.wind?.speed || null, // m/s
      humidity: weatherData.main?.humidity || null, // percentage
    };
  } catch (error) {
    console.error('Error fetching from OpenWeather:', error);
    return { aqi: null, temperature: null, wind_speed: null, humidity: null };
  }
}

serve(async (req) => {
  try {
    // Get Supabase client with service role key
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error('Missing Supabase environment variables');
    }
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    // Get location from query params or use default
    const url = new URL(req.url);
    const lat = parseFloat(url.searchParams.get('lat') || String(DEFAULT_LAT));
    const lon = parseFloat(url.searchParams.get('lon') || String(DEFAULT_LON));
    const location = url.searchParams.get('location') || `${lat},${lon}`;
    
    // Fetch environmental data from OpenWeatherMap
    const envData = await fetchFromOpenWeather(lat, lon);
    
    // Save to env_data table (with location)
    const { data, error } = await supabase
      .from('env_data')
      .insert([{
        aqi: envData.aqi,
        temperature: envData.temperature,
        wind_speed: envData.wind_speed,
        humidity: envData.humidity,
        location: location,
      }])
      .select()
      .single();
    
    if (error) {
      console.error('Error saving environmental data:', error);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: error.message,
          data: envData 
        }),
        { 
          status: 500, 
          headers: { 'Content-Type': 'application/json' } 
        }
      );
    }
    
    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Environmental data updated successfully',
        data 
      }),
      { 
        status: 200, 
        headers: { 'Content-Type': 'application/json' } 
      }
    );
  } catch (error) {
    console.error('Error in update_env_data function:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error.message || 'Unknown error occurred' 
      }),
      { 
        status: 500, 
        headers: { 'Content-Type': 'application/json' } 
      }
    );
  }
});
