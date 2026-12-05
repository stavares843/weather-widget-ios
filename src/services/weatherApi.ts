import { Coordinates, Location, WeatherData } from '../types/weather';

const GEOCODING_API = 'https://geocoding-api.open-meteo.com/v1/search';
const WEATHER_API = 'https://api.open-meteo.com/v1/forecast';

/**
 * Search for locations by name using Open-Meteo Geocoding API
 */
export const searchLocations = async (query: string): Promise<Location[]> => {
  if (!query.trim()) return [];

  try {
    const response = await fetch(
      `${GEOCODING_API}?name=${encodeURIComponent(query)}&count=10&language=en&format=json`
    );
    
    if (!response.ok) {
      throw new Error(`Geocoding API error: ${response.status}`);
    }

    const data = await response.json();
    
    if (!data.results) return [];

    return data.results.map((result: any): Location => ({
      name: result.name,
      country: result.country,
      region: result.admin1,
      latitude: result.latitude,
      longitude: result.longitude,
    }));
  } catch (error) {
    console.error('Error searching locations:', error);
    throw new Error('Failed to search locations');
  }
};

/**
 * Get current weather, today's high and low, and the next 12 hours for given coordinates.
 * Temperatures are in °C; the UI converts them.
 */
export const getCurrentWeather = async (
  coordinates: Coordinates,
  location?: Location
): Promise<WeatherData> => {
  try {
    const { latitude, longitude } = coordinates;
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: 'temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m',
      hourly: 'temperature_2m,weather_code,precipitation_probability,is_day',
      daily: 'temperature_2m_max,temperature_2m_min,uv_index_max',
      forecast_hours: '12',
      forecast_days: '1',
      timezone: 'auto',
    });

    const response = await fetch(`${WEATHER_API}?${params.toString()}`);

    if (!response.ok) {
      throw new Error(`Weather API error: ${response.status}`);
    }

    const data = await response.json();

    if (!data.current) {
      throw new Error('No current weather data available');
    }

    // If no location provided, create a basic one from coordinates
    const weatherLocation: Location = location || {
      name: `${latitude.toFixed(2)}, ${longitude.toFixed(2)}`,
      country: '',
      latitude,
      longitude,
    };

    const times: string[] = data.hourly?.time ?? [];
    const hourly = times.map((time, i) => ({
      time,
      temperature: data.hourly.temperature_2m[i],
      weatherCode: data.hourly.weather_code[i],
      precipitationProbability: data.hourly.precipitation_probability?.[i] ?? null,
      isDay: data.hourly.is_day?.[i] !== 0,
    }));

    return {
      temperature: data.current.temperature_2m,
      weatherCode: data.current.weather_code,
      location: weatherLocation,
      timestamp: new Date(),
      details: {
        feelsLike: data.current.apparent_temperature,
        windSpeed: data.current.wind_speed_10m,
        uvMax: data.daily?.uv_index_max?.[0] ?? null,
        high: data.daily?.temperature_2m_max?.[0] ?? data.current.temperature_2m,
        low: data.daily?.temperature_2m_min?.[0] ?? data.current.temperature_2m,
        isDay: data.current.is_day === 1,
        hourly,
      },
    };
  } catch (error) {
    console.error('Error fetching weather:', error);
    throw new Error('Failed to fetch weather data');
  }
};

/**
 * Get weather for a specific location by name
 */
export const getWeatherByLocation = async (locationName: string): Promise<WeatherData> => {
  const locations = await searchLocations(locationName);
  
  if (locations.length === 0) {
    throw new Error('Location not found');
  }

  const location = locations[0]; // Use first result
  return getCurrentWeather(
    { latitude: location.latitude, longitude: location.longitude },
    location
  );
};