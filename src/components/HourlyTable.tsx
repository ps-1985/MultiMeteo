import React, { useMemo, useState } from 'react';
import type { HourlySpreadData, WeatherModelId, WeatherVariable } from '../types/weather';
import { WEATHER_MODELS, WEATHER_VARIABLES } from '../constants/models';
import { agreement, fmt } from '../lib/format';
import { dayLong, dayKey, hourLabel } from '../lib/time';
import { Segmented, cx } from './ui';

interface Props {
  points: HourlySpreadData[];
  offset: number;
  models: WeatherModelId[];
  variable: WeatherVariable;
  selectedIndex: number;
  onSelectIndex: (absIndex: number) => void;
}

type Step = 1 | 3 | 6;

export const HourlyTable: React.FC<Props> = ({ points, offset, models, variable, selectedIndex, onSelectIndex }) => {
  const [step, setStep] = useState<Step>(3);
  const threshold = WEATHER_VARIABLES[variable].divergenceThresholds.high;

  const rows = useMemo(
    () =>
      points
        .map((p, i) => ({ p, abs: i + offset }))
        .filter(({ p }, i) => i === 0 || Number(p.time.slice(11, 13)) % step === 0),
    [points, offset, step]
  );

  return (
    <div>
      <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
        <p className="text-xs text-muted">
          Valori di ogni modello; in colore gli scarti dalla media oltre {threshold} {WEATHER_VARIABLES[variable].unit}.
        </p>
        <Segmented<Step>
          ariaLabel="Intervallo righe"
          size="sm"
          value={step}
          onChange={setStep}
          options={[
            { value: 1, label: '1 h' },
            { value: 3, label: '3 h' },
            { value: 6, label: '6 h' }
          ]}
        />
      </div>
      <div className="scroll-x max-h-[560px] overflow-y-auto border-t border-line">
        <table className="w-full border-collapse text-sm">
          <thead className="sticky top-0 z-10 bg-surface text-xs text-muted">
            <tr className="border-b border-line">
              <th scope="col" className="sticky left-0 bg-surface py-2 pl-4 pr-3 text-left font-medium sm:pl-5">Ora</th>
              <th scope="col" className="px-3 py-2 text-right font-medium text-ink">Media</th>
              <th scope="col" className="px-3 py-2 text-right font-medium" title="Differenza tra il modello più alto e il più basso">Scarto</th>
              {models.map((m) => (
                <th key={m} scope="col" className="whitespace-nowrap px-3 py-2 text-right font-medium">
                  <span className="mr-1.5 inline-block h-[3px] w-2.5 rounded-full align-middle" style={{ background: WEATHER_MODELS[m].color }} />
                  {WEATHER_MODELS[m].shortName}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ p, abs }, i) => {
              const newDay = i === 0 || dayKey(rows[i - 1].p.time) !== dayKey(p.time);
              const level = agreement(p.spread, variable);
              const selected = abs === selectedIndex;
              return (
                <React.Fragment key={p.time}>
                  {newDay && (
                    <tr className="bg-surface-2/60">
                      <th colSpan={3 + models.length} scope="rowgroup" className="sticky left-0 py-1.5 pl-4 text-left text-xs font-medium text-ink-2 sm:pl-5">
                        {dayLong(p.time).replace(/^./, (c) => c.toUpperCase())}
                      </th>
                    </tr>
                  )}
                  <tr
                    onClick={() => onSelectIndex(abs)}
                    aria-selected={selected}
                    className={cx('num cursor-pointer border-b border-line/60 hover:bg-surface-2', selected && 'bg-accent-soft hover:bg-accent-soft')}
                  >
                    <td className={cx('sticky left-0 py-1.5 pl-4 pr-3 text-muted sm:pl-5', selected ? 'bg-accent-soft' : 'bg-surface')}>{hourLabel(p.time)}</td>
                    <td className="px-3 py-1.5 text-right font-medium">{fmt(p.consensus, variable)}</td>
                    <td
                      className={cx(
                        'px-3 py-1.5 text-right',
                        level === 'alto' && 'text-muted',
                        level === 'medio' && 'text-warn',
                        level === 'basso' && 'text-bad'
                      )}
                    >
                      {fmt(p.spread, variable)}
                    </td>
                    {models.map((m) => {
                      const v = p.modelValues[m];
                      const dev = typeof v === 'number' && p.consensus !== null ? v - p.consensus : 0;
                      const far = Math.abs(dev) >= threshold;
                      return (
                        <td
                          key={m}
                          className={cx('px-3 py-1.5 text-right', far ? (dev > 0 ? 'text-bad' : 'text-accent') : 'text-ink-2')}
                          title={far ? `${dev > 0 ? '+' : ''}${dev.toFixed(1)} rispetto alla media` : undefined}
                        >
                          {fmt(v, variable)}
                        </td>
                      );
                    })}
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
