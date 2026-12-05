// Types for weather data
export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface Location {
  name: string;
  country: string;
  region?: string;
  latitude: number;
  longitude: number;
}

export interface HourlyPoint {
  time: string; // local time from Open-Meteo, e.g. "2026-12-05T14:00"
  temperature: number; // °C
  weatherCode: number;
  precipitationProbability: number | null; // %
  isDay: boolean;
}

export interface WeatherDetails {
  feelsLike: number; // °C
  windSpeed: number; // km/h
  uvMax: number | null;
  high: number; // °C
  low: number; // °C
  isDay: boolean;
  hourly: HourlyPoint[]; // next 12 hours, starting with the current hour
}

export interface WeatherData {
  temperature: number; // °C
  weatherCode: number;
  location: Location;
  timestamp: Date;
  details?: WeatherDetails; // missing in weather saved by older versions
}

export interface WeatherSnapshot {
  city: string;
  temp: number;
  emoji: string;
  updatedAt: Date;
  // Used by the iOS widget to fetch fresh weather on its own
  latitude: number;
  longitude: number;
  unit: 'C' | 'F';
}

// Weather codes to emoji mapping based on WMO codes. At night, clear and cloudy skies use the moon.
export const weatherCodeToEmoji = (code: number, isDay = true): string => {
  if (code === 0 || code === 1) return isDay ? '☀️' : '🌙'; // Clear, mostly clear
  if (code === 2 || code === 3) return isDay ? '⛅️' : '☁️'; // Partly cloudy, cloudy
  if (code >= 45 && code <= 48) return '🌫️'; // Fog
  if (code >= 51 && code <= 67) return '🌧️'; // Rain
  if (code >= 71 && code <= 77) return '❄️'; // Snow
  if (code >= 80 && code <= 99) return '⛈️'; // Thunderstorms
  return isDay ? '☀️' : '🌙';
};

// Short description of WMO weather codes
export const weatherCodeToText = (code: number): string => {
  if (code === 0) return 'Clear';
  if (code === 1) return 'Mostly clear';
  if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Cloudy';
  if (code >= 45 && code <= 48) return 'Fog';
  if (code >= 51 && code <= 57) return 'Drizzle';
  if (code >= 61 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Showers';
  if (code >= 85 && code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Clear';
};

export const formatTemperature = (temp: number, unit: 'C' | 'F' = 'C'): string => {
  const rounded = Math.round(temp);
  return `${rounded}°${unit}`;
};

export const celsiusToFahrenheit = (celsius: number): number => {
  return (celsius * 9/5) + 32;
};