import React, { useMemo } from 'react';
import type { MultiModelForecast } from '../types/weather';
import { dailySummary } from '../lib/aggregate';
import { agreement, fmt } from '../lib/format';
import { dayKey, parts } from '../lib/time';
import { cx } from './ui';

const WD = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];

interface Props {
  forecast: MultiModelForecast;
  nowIndex: number;
  selectedIndex: number;
  onSelectIndex: (i: number) => void;
}

/**
 * Seven-day strip. The bar spans the consensus min–max of each day on a scale
 * shared by the whole week, like a classic weather app, so warm and cold days
 * read at a glance.
 */
export const DailyOutlook: React.FC<Props> = ({ forecast, nowIndex, selectedIndex, onSelectIndex }) => {
  const days = useMemo(() => dailySummary(forecast, nowIndex, 7), [forecast, nowIndex]);
  const lo = Math.min(...days.map((d) => d.tMin ?? Infinity));
  const hi = Math.max(...days.map((d) => d.tMax ?? -Infinity));
  const span = Math.max(1, hi - lo);
  const selectedDay = forecast.timestamps[selectedIndex] ? dayKey(forecast.timestamps[selectedIndex]) : '';

  return (
    <ol className="scroll-x no-scrollbar grid auto-cols-[minmax(84px,1fr)] grid-flow-col divide-x divide-line">
      {days.map((d, i) => {
        const p = parts(d.day);
        const level = agreement(d.tSpreadMax, 'temperature_2m');
        const left = d.tMin === null ? 0 : ((d.tMin - lo) / span) * 100;
        const width = d.tMin === null || d.tMax === null ? 0 : Math.max(4, ((d.tMax - d.tMin) / span) * 100);
        // jump to the same hour of the selected day, or midday
        const target = i === 0 ? nowIndex : Math.min(forecast.timestamps.length - 1, d.firstIndex + 12);
        const active = selectedDay === d.day;
        return (
          <li key={d.day}>
            <button
              type="button"
              onClick={() => onSelectIndex(target)}
              aria-pressed={active}
              className={cx('block w-full px-3 py-3 text-left transition-colors hover:bg-surface-2', active && 'bg-surface-2')}
            >
              <div className="flex items-baseline justify-between text-xs">
                <span className={cx('font-medium', active ? 'text-ink' : 'text-ink-2')}>{i === 0 ? 'Oggi' : WD[p.weekday]}</span>
                <span className="num text-muted">{p.d}</span>
              </div>
              <div className="num mt-2 flex items-baseline justify-between text-sm">
                <span className="text-muted">{fmt(d.tMin, 'temperature_2m')}°</span>
                <span className="font-medium">{fmt(d.tMax, 'temperature_2m')}°</span>
              </div>
              <div className="relative mt-1.5 h-1 rounded-full bg-line">
                <div className="absolute inset-y-0 rounded-full bg-ink" style={{ left: `${left}%`, width: `${width}%` }} />
              </div>
              <div className="num mt-2 flex items-baseline justify-between text-xs text-muted">
                <span title="Pioggia totale prevista (media dei modelli)">
                  {d.rain !== null && d.rain >= 0.1 ? `${fmt(d.rain, 'precipitation')} mm` : '–'}
                </span>
                <span
                  title={level ? `Scarto massimo tra i modelli: ${fmt(d.tSpreadMax, 'temperature_2m')}°` : ''}
                  className={cx(
                    'inline-block size-1.5 rounded-full',
                    level === 'alto' && 'bg-good',
                    level === 'medio' && 'bg-warn',
                    level === 'basso' && 'bg-bad'
                  )}
                />
              </div>
            </button>
          </li>
        );
      })}
    </ol>
  );
};
