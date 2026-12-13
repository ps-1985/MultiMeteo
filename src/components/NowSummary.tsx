import React from 'react';
import type { MultiModelForecast, WeatherVariable } from '../types/weather';
import { WEATHER_MODELS } from '../constants/models';
import { extremes } from '../lib/aggregate';
import { AGREEMENT_COLOR, AGREEMENT_TEXT, agreement, fmt } from '../lib/format';
import { dayHour } from '../lib/time';
import { cx } from './ui';

interface Props {
  forecast: MultiModelForecast;
  index: number;
  nowIndex: number;
  onBackToNow: () => void;
}

export const NowSummary: React.FC<Props> = ({ forecast, index, nowIndex, onBackToNow }) => {
  const get = (v: WeatherVariable) => forecast.hourly[v][index];
  const t = get('temperature_2m');
  if (!t) return null;
  const level = agreement(t.spread, 'temperature_2m');
  const ext = extremes(t, forecast.activeModels);
  const isNow = index === nowIndex;
  const p = get('precipitation');
  const w = get('wind_speed_10m');
  const g = get('wind_gusts_10m');
  const sp = get('surface_pressure');

  return (
    <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] md:gap-10">
      <div>
        <div className="flex items-baseline gap-3 text-sm text-muted">
          <span className="font-medium text-ink">{isNow ? 'Adesso' : dayHour(t.time)}</span>
          {isNow ? (
            <span className="num">{dayHour(t.time)}</span>
          ) : (
            <button type="button" onClick={onBackToNow} className="underline decoration-line-strong underline-offset-4 hover:text-ink">
              torna ad adesso
            </button>
          )}
        </div>

        <div className="mt-2 flex items-start gap-1">
          <span className="num text-[64px] font-medium leading-none tracking-tighter sm:text-[76px]">
            {fmt(t.consensus, 'temperature_2m')}
          </span>
          <span className="mt-2 text-2xl text-muted">°C</span>
        </div>

        <p className="mt-3 text-sm text-ink-2">
          media di {forecast.activeModels.length} modelli, da{' '}
          <span className="num text-ink">{fmt(t.min, 'temperature_2m')}°</span> a{' '}
          <span className="num text-ink">{fmt(t.max, 'temperature_2m')}°</span>
        </p>
        {level && (
          <p className="mt-1 text-sm">
            <span className={cx('font-medium', AGREEMENT_COLOR[level])}>{AGREEMENT_TEXT[level]}</span>
            {ext && level !== 'alto' && (
              <span className="text-muted">
                {' '}
                · {WEATHER_MODELS[ext.low.model].shortName} il più freddo, {WEATHER_MODELS[ext.high.model].shortName} il più caldo
              </span>
            )}
          </p>
        )}
      </div>

      <dl className="grid grid-cols-3 divide-x divide-line self-end border-t border-line pt-4 md:border-t-0 md:pt-0">
        <Stat
          label="Pioggia"
          value={fmt(p?.consensus, 'precipitation')}
          unit="mm/h"
          detail={p && p.max !== null && p.max > 0 ? `fino a ${fmt(p.max, 'precipitation')} mm` : 'nessun modello'}
          first
        />
        <Stat
          label="Vento"
          value={fmt(w?.consensus, 'wind_speed_10m')}
          unit="km/h"
          detail={g?.consensus !== null && g?.consensus !== undefined ? `raffiche ${fmt(g.consensus, 'wind_gusts_10m')}` : ''}
        />
        <Stat
          label="Pressione"
          value={fmt(sp?.consensus, 'surface_pressure')}
          unit="hPa"
          detail={sp?.spread !== null && sp?.spread !== undefined ? `scarto ${fmt(sp.spread, 'surface_pressure')} hPa` : ''}
        />
      </dl>
    </div>
  );
};

function Stat({ label, value, unit, detail, first }: { label: string; value: string; unit: string; detail: string; first?: boolean }) {
  return (
    <div className={cx('min-w-0', first ? 'pr-3' : 'px-3 sm:px-5')}>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1">
        <span className="num text-2xl font-medium tracking-tight">{value}</span>
        <span className="ml-1 text-xs text-muted">{unit}</span>
      </dd>
      <dd className="mt-0.5 truncate text-xs text-muted">{detail}</dd>
    </div>
  );
}
