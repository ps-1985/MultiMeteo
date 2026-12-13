import type { WeatherVariable } from '../types/weather';
import { WEATHER_VARIABLES } from '../constants/models';

const DECIMALS: Record<WeatherVariable, number> = {
  temperature_2m: 1,
  precipitation: 1,
  wind_speed_10m: 0,
  wind_gusts_10m: 0,
  surface_pressure: 0
};

export function fmt(value: number | null | undefined, variable: WeatherVariable): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '–';
  const s = value.toFixed(DECIMALS[variable]);
  return s === '-0' || s === '-0.0' ? s.slice(1) : s.replace('-', '−');
}

export function unitOf(variable: WeatherVariable): string {
  return variable === 'temperature_2m' ? '°' : WEATHER_VARIABLES[variable].unit;
}

export type Agreement = 'alto' | 'medio' | 'basso';

export function agreement(spread: number | null, variable: WeatherVariable): Agreement | null {
  if (spread === null) return null;
  const t = WEATHER_VARIABLES[variable].divergenceThresholds;
  if (spread < t.moderate) return 'alto';
  if (spread < t.high) return 'medio';
  return 'basso';
}

export const AGREEMENT_TEXT: Record<Agreement, string> = {
  alto: 'Modelli concordi',
  medio: 'Qualche divergenza',
  basso: 'Modelli in disaccordo'
};

export const AGREEMENT_COLOR: Record<Agreement, string> = {
  alto: 'text-good',
  medio: 'text-warn',
  basso: 'text-bad'
};
