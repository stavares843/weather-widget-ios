// Colours for the weather screen. By day the background follows the weather
// (blue sky, grey rain, dark storm); at night it switches to a dark palette
// with a single yellow accent.

export interface SkyPalette {
  gradient: [string, string];
  text: string;
  subtle: string; // secondary text
  glass: string; // translucent panels
  accent: string; // chart line and primary button
  onAccent: string; // text on the accent colour
  statusBar: 'light' | 'dark';
}

const NIGHT: SkyPalette = {
  gradient: ['#0e1116', '#1a2130'],
  text: '#e8edf3',
  subtle: '#8b97a4',
  glass: 'rgba(255,255,255,0.07)',
  accent: '#ffcf4a',
  onAccent: '#111111',
  statusBar: 'light',
};

const day = (top: string, bottom: string, darkText = false): SkyPalette => ({
  gradient: [top, bottom],
  text: darkText ? '#15202b' : '#ffffff',
  subtle: darkText ? 'rgba(21,32,43,0.65)' : 'rgba(255,255,255,0.8)',
  glass: darkText ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.2)',
  accent: darkText ? '#15202b' : '#ffffff',
  onAccent: darkText ? '#ffffff' : '#15202b',
  statusBar: darkText ? 'dark' : 'light',
});

export const skyPalette = (weatherCode: number, isDay: boolean): SkyPalette => {
  if (!isDay) return NIGHT;
  if (weatherCode >= 95) return day('#2f3542', '#5d6675'); // thunderstorm
  if (weatherCode >= 71 && weatherCode <= 77) return day('#9db9d3', '#e8eff5', true); // snow
  if (weatherCode >= 85 && weatherCode <= 86) return day('#9db9d3', '#e8eff5', true); // snow showers
  if (weatherCode >= 51) return day('#4a5868', '#8a99a8'); // drizzle, rain, showers
  if (weatherCode >= 45) return day('#9aa5ae', '#d4d9dd', true); // fog
  if (weatherCode === 3) return day('#6f8fae', '#b9c9d8'); // cloudy
  return day('#3f8ee8', '#a9d3f8'); // clear and partly cloudy
};
