// Supabase Edge Function to fetch and store environmental data
// This function should be called periodically (e.g., every 5 minutes) via cron job

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const OPENWEATHER_API_KEY = Deno.env.get('OPENWEATHER_API_KEY') || '';
const AIRVISUAL_API_KEY = Deno.env.get('AIRVISUAL_API_KEY') || '';
const DEFAULT_LAT = 40.7128; // New York
const DEFAULT_LON = -74.0060;

interface EnvDataResponse {
  aqi: number | null;
  temperature: number | null;
  wind_speed: number | null;
  humidity: number | null;
  location?: string;
}

async function fetchFromOpenWeather(lat: number, lon: number): Promise<EnvDataResponse> {
  if (!OPENWEATHER_API_KEY) {
    return { aqi: null, temperature: null, wind_speed: null, humidity: null };
  }

  try {
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
    const weatherResponse = await fetch(weatherUrl);
    
    if (!weatherResponse.ok) {
      throw new Error(`OpenWeather API error: ${weatherResponse.status}`);
    }
    
    const weatherData = await weatherResponse.json();
    
    const airPollutionUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}`;
    const airPollutionResponse = await fetch(airPollutionUrl);
    
    let aqi = null;
    if (airPollutionResponse.ok) {
      const airData = await airPollutionResponse.json();
      const aqiValue = airData.list?.[0]?.main?.aqi || null;
      if (aqiValue) {
        aqi = Math.round((aqiValue / 5) * 500);
      }
    }
    
    return {
      aqi,
      temperature: weatherData.main?.temp || null,
      wind_speed: weatherData.wind?.speed || null,
      humidity: weatherData.main?.humidity || null,
      location: `${lat},${lon}`,
    };
  } catch (error) {
    console.error('Error fetching from OpenWeather:', error);
    return { aqi: null, temperature: null, wind_speed: null, humidity: null };
  }
}

async function fetchFromAirVisual(lat: number, lon: number): Promise<EnvDataResponse> {
  if (!AIRVISUAL_API_KEY) {
    return { aqi: null, temperature: null, wind_speed: null, humidity: null };
  }

  try {
    const url = `https://api.airvisual.com/v2/nearest_city?lat=${lat}&lon=${lon}&key=${AIRVISUAL_API_KEY}`;
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`AirVisual API error: ${response.status}`);
    }
    
    const data = await response.json();
    const current = data.data?.current;
    
    return {
      aqi: current?.pollution?.aqius || null,
      temperature: current?.weather?.tp || null,
      wind_speed: current?.weather?.ws || null,
      humidity: current?.weather?.hu || null,
      location: data.data?.city || `${lat},${lon}`,
    };
  } catch (error) {
    console.error('Error fetching from AirVisual:', error);
    return { aqi: null, temperature: null, wind_speed: null, humidity: null };
  }
}

async function fetchEnvironmentalData(lat: number, lon: number): Promise<EnvDataResponse> {
  if (AIRVISUAL_API_KEY) {
    const airVisualData = await fetchFromAirVisual(lat, lon);
    if (airVisualData.aqi !== null) {
      return airVisualData;
    }
  }
  
  if (OPENWEATHER_API_KEY) {
    return await fetchFromOpenWeather(lat, lon);
  }
  
  return { aqi: null, temperature: null, wind_speed: null, humidity: null };
}

serve(async (req) => {
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    
    // Get location from query params or use default
    const url = new URL(req.url);
    const lat = parseFloat(url.searchParams.get('lat') || String(DEFAULT_LAT));
    const lon = parseFloat(url.searchParams.get('lon') || String(DEFAULT_LON));
    
    // Fetch environmental data
    const envData = await fetchEnvironmentalData(lat, lon);
    
    // Save to database
    const { data, error } = await supabase
      .from('env_data')
      .insert([{
        aqi: envData.aqi,
        temperature: envData.temperature,
        wind_speed: envData.wind_speed,
        humidity: envData.humidity,
        location: envData.location,
      }])
      .select()
      .single();
    
    if (error) {
      console.error('Error saving environmental data:', error);
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }
    
    return new Response(
      JSON.stringify({ success: true, data }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in env-data-fetcher:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
});

