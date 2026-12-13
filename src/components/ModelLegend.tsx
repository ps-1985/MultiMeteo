import React from 'react';
import type { WeatherModelId } from '../types/weather';
import { MODEL_LIST } from '../constants/models';
import { cx } from './ui';

interface Props {
  /** models the API returned for this location */
  available: WeatherModelId[];
  enabled: WeatherModelId[];
  onToggle: (m: WeatherModelId) => void;
  onSetEnabled: (m: WeatherModelId[]) => void;
  onHover: (m: WeatherModelId | null) => void;
}

const MAIN: WeatherModelId[] = ['ecmwf_ifs025', 'icon_seamless', 'gfs_seamless'];

/** The chart legend doubles as the model switch: click to include or exclude a model from the mean. */
export const ModelLegend: React.FC<Props> = ({ available, enabled, onToggle, onSetEnabled, onHover }) => {
  const allOn = available.every((m) => enabled.includes(m));
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
      <span className="mr-1 inline-flex items-center gap-1.5 px-1.5 py-1 text-xs font-medium">
        <span className="h-[3px] w-4 rounded-full bg-ink" aria-hidden />
        Media
      </span>
      <span className="mr-2 inline-flex items-center gap-1.5 px-1.5 py-1 text-xs text-muted">
        <span className="h-2.5 w-4 rounded-[2px] bg-[var(--band)] ring-1 ring-inset ring-line" aria-hidden />
        min–max
      </span>
      {MODEL_LIST.map((m) => {
        const isAvailable = available.includes(m.id);
        const on = isAvailable && enabled.includes(m.id);
        return (
          <button
            key={m.id}
            type="button"
            disabled={!isAvailable}
            aria-pressed={on}
            onClick={() => onToggle(m.id)}
            onMouseEnter={() => on && onHover(m.id)}
            onMouseLeave={() => onHover(null)}
            onFocus={() => on && onHover(m.id)}
            onBlur={() => onHover(null)}
            title={
              isAvailable
                ? `${m.name} · ${m.resolution}\n${m.description}\n\nClic per ${on ? 'escluderlo dalla' : 'includerlo nella'} media`
                : `${m.name}: non copre questa località`
            }
            className={cx(
              'inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs transition-colors',
              on ? 'text-ink hover:bg-surface-2' : 'text-muted/70 hover:bg-surface-2',
              !isAvailable && 'cursor-not-allowed line-through decoration-line-strong hover:bg-transparent'
            )}
          >
            <span
              aria-hidden
              className="h-[3px] w-3 rounded-full"
              style={{ background: on ? m.color : 'var(--line-strong)' }}
            />
            {m.shortName}
          </button>
        );
      })}
      <span className="mx-1 h-4 w-px bg-line" aria-hidden />
      <button
        type="button"
        onClick={() => onSetEnabled(allOn ? MAIN.filter((m) => available.includes(m)) : available)}
        className="rounded-md px-1.5 py-1 text-xs text-muted underline decoration-line-strong underline-offset-4 hover:text-ink"
      >
        {allOn ? 'Solo ECMWF, ICON, GFS' : 'Tutti i modelli'}
      </button>
    </div>
  );
};
