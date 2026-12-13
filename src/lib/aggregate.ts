import type { HourlySpreadData, MultiModelForecast, WeatherModelId, WeatherVariable } from '../types/weather';
import { dayKey } from './time';

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Rebuilds consensus, min, max, spread and standard deviation using only the
 * enabled models, so toggling a model is instant and needs no new request.
 */
export function withModels(forecast: MultiModelForecast, enabled: WeatherModelId[]): MultiModelForecast {
  const models = forecast.activeModels.filter((m) => enabled.includes(m));
  const hourly = {} as Record<WeatherVariable, HourlySpreadData[]>;
  (Object.keys(forecast.hourly) as WeatherVariable[]).forEach((v) => {
    hourly[v] = forecast.hourly[v].map((pt) => {
      const vals: number[] = [];
      models.forEach((m) => {
        const x = pt.modelValues[m];
        if (typeof x === 'number') vals.push(x);
      });
      if (vals.length === 0) {
        return { ...pt, consensus: null, min: null, max: null, spread: null, stdDev: null };
      }
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const sd = Math.sqrt(vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length);
      return { ...pt, consensus: r1(mean), min, max, spread: r1(max - min), stdDev: r1(sd) };
    });
  });
  return { ...forecast, activeModels: models, hourly };
}

export interface ModelExtreme {
  model: WeatherModelId;
  value: number;
}

export function extremes(pt: HourlySpreadData, models: WeatherModelId[]): { low: ModelExtreme; high: ModelExtreme } | null {
  let low: ModelExtreme | null = null;
  let high: ModelExtreme | null = null;
  models.forEach((m) => {
    const v = pt.modelValues[m];
    if (typeof v !== 'number') return;
    if (!low || v < low.value) low = { model: m, value: v };
    if (!high || v > high.value) high = { model: m, value: v };
  });
  if (!low || !high) return null;
  return { low, high };
}

export interface DaySummary {
  day: string; // YYYY-MM-DD
  firstIndex: number;
  tMin: number | null;
  tMax: number | null;
  rain: number | null; // consensus daily total
  rainMax: number | null; // wettest model's daily total
  windMax: number | null;
  tSpreadMax: number | null;
}

/** Per-day summary from `fromIndex` onward, using hourly consensus values. */
export function dailySummary(forecast: MultiModelForecast, fromIndex: number, days = 7): DaySummary[] {
  const t = forecast.hourly.temperature_2m;
  const p = forecast.hourly.precipitation;
  const w = forecast.hourly.wind_speed_10m;
  const out: DaySummary[] = [];
  const byDay = new Map<string, DaySummary & { modelRain: Record<string, number> }>();

  for (let i = fromIndex; i < t.length; i++) {
    const key = dayKey(t[i].time);
    let d = byDay.get(key);
    if (!d) {
      if (byDay.size >= days) break;
      d = { day: key, firstIndex: i, tMin: null, tMax: null, rain: null, rainMax: null, windMax: null, tSpreadMax: null, modelRain: {} };
      byDay.set(key, d);
    }
    const tc = t[i].consensus;
    if (tc !== null) {
      d.tMin = d.tMin === null ? tc : Math.min(d.tMin, tc);
      d.tMax = d.tMax === null ? tc : Math.max(d.tMax, tc);
    }
    const ts = t[i].spread;
    if (ts !== null) d.tSpreadMax = d.tSpreadMax === null ? ts : Math.max(d.tSpreadMax, ts);
    const pc = p[i]?.consensus;
    if (pc !== null && pc !== undefined) d.rain = (d.rain ?? 0) + pc;
    Object.entries(p[i]?.modelValues ?? {}).forEach(([m, v]) => {
      if (typeof v === 'number') d!.modelRain[m] = (d!.modelRain[m] ?? 0) + v;
    });
    const wc = w[i]?.consensus;
    if (wc !== null && wc !== undefined) d.windMax = d.windMax === null ? wc : Math.max(d.windMax, wc);
  }

  byDay.forEach((d) => {
    const totals = Object.values(d.modelRain);
    const { modelRain: _omit, ...rest } = d;
    void _omit;
    out.push({
      ...rest,
      rain: rest.rain === null ? null : r1(rest.rain),
      rainMax: totals.length ? r1(Math.max(...totals)) : null
    });
  });
  return out;
}
