// Environmental data fetching service
// Fetches real-time AQI, temperature, wind speed, and humidity from external APIs

import { createClient } from './client';

interface EnvDataResponse {
  aqi: number | null;
  temperature: number | null;
  wind_speed: number | null;
  humidity: number | null;
  location?: string;
}

// OpenWeatherMap API configuration
const OPENWEATHER_API_KEY = Deno.env.get('OPENWEATHER_API_KEY') || '';
const AIRVISUAL_API_KEY = Deno.env.get('AIRVISUAL_API_KEY') || '';

// Default location (can be configured)
const DEFAULT_LAT = 40.7128; // New York
const DEFAULT_LON = -74.0060;

/**
 * Fetch environmental data from OpenWeatherMap API
 */
async function fetchFromOpenWeather(lat: number = DEFAULT_LAT, lon: number = DEFAULT_LON): Promise<EnvDataResponse> {
  if (!OPENWEATHER_API_KEY) {
    console.warn('OPENWEATHER_API_KEY not configured');
    return {
      aqi: null,
      temperature: null,
      wind_speed: null,
      humidity: null,
    };
  }

  try {
    // Fetch current weather
    const weatherUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}&units=metric`;
    const weatherResponse = await fetch(weatherUrl);
    
    if (!weatherResponse.ok) {
      throw new Error(`OpenWeather API error: ${weatherResponse.status}`);
    }
    
    const weatherData = await weatherResponse.json();
    
    // Fetch air pollution data
    const airPollutionUrl = `https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${OPENWEATHER_API_KEY}`;
    const airPollutionResponse = await fetch(airPollutionUrl);
    
    let aqi = null;
    if (airPollutionResponse.ok) {
      const airData = await airPollutionResponse.json();
      // OpenWeather provides AQI on a scale of 1-5, convert to standard AQI (0-500)
      const aqiValue = airData.list?.[0]?.main?.aqi || null;
      if (aqiValue) {
        // Convert 1-5 scale to approximate 0-500 scale
        aqi = Math.round((aqiValue / 5) * 500);
      }
    }
    
    return {
      aqi,
      temperature: weatherData.main?.temp || null,
      wind_speed: weatherData.wind?.speed || null, // m/s
      humidity: weatherData.main?.humidity || null,
      location: `${lat},${lon}`,
    };
  } catch (error) {
    console.error('Error fetching from OpenWeather:', error);
    return {
      aqi: null,
      temperature: null,
      wind_speed: null,
      humidity: null,
    };
  }
}

/**
 * Fetch environmental data from AirVisual API (IQAir)
 */
async function fetchFromAirVisual(lat: number = DEFAULT_LAT, lon: number = DEFAULT_LON): Promise<EnvDataResponse> {
  if (!AIRVISUAL_API_KEY) {
    console.warn('AIRVISUAL_API_KEY not configured');
    return {
      aqi: null,
      temperature: null,
      wind_speed: null,
      humidity: null,
    };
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
      temperature: current?.weather?.tp || null, // Celsius
      wind_speed: current?.weather?.ws || null, // m/s
      humidity: current?.weather?.hu || null,
      location: data.data?.city || `${lat},${lon}`,
    };
  } catch (error) {
    console.error('Error fetching from AirVisual:', error);
    return {
      aqi: null,
      temperature: null,
      wind_speed: null,
      humidity: null,
    };
  }
}

/**
 * Fetch environmental data (tries AirVisual first, falls back to OpenWeather)
 */
export async function fetchEnvironmentalData(
  lat: number = DEFAULT_LAT,
  lon: number = DEFAULT_LON
): Promise<EnvDataResponse> {
  // Try AirVisual first (better AQI data)
  if (AIRVISUAL_API_KEY) {
    const airVisualData = await fetchFromAirVisual(lat, lon);
    if (airVisualData.aqi !== null) {
      return airVisualData;
    }
  }
  
  // Fallback to OpenWeather
  if (OPENWEATHER_API_KEY) {
    return await fetchFromOpenWeather(lat, lon);
  }
  
  // If no API keys, return null values
  return {
    aqi: null,
    temperature: null,
    wind_speed: null,
    humidity: null,
    location: `${lat},${lon}`,
  };
}

/**
 * Save environmental data to Supabase
 */
export async function saveEnvironmentalData(envData: EnvDataResponse) {
  const supabase = createClient();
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
    throw error;
  }
  
  return data;
}
