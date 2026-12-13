import React from 'react';
import type { ModelAccuracyStats } from '../types/verification';
import type { WeatherModelId } from '../types/weather';
import { WEATHER_MODELS } from '../constants/models';
import { cx } from './ui';

interface Props {
  rows: ModelAccuracyStats[];
  onHover: (m: WeatherModelId | null) => void;
}

const n = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? '–' : v.toFixed(d).replace('-', '−'));

/** Ranking by mean absolute temperature error over the past part of the window. */
export const Leaderboard: React.FC<Props> = ({ rows, onHover }) => {
  if (rows.length === 0) {
    return (
      <p className="px-4 py-6 text-sm text-muted sm:px-5">
        Ancora nessun confronto possibile in questo periodo: servono ore in cui ci siano sia la previsione sia il dato osservato.
      </p>
    );
  }
  const worst = Math.max(...rows.map((r) => r.mae_temp), 0.1);

  return (
    <div className="scroll-x">
      <table className="w-full border-collapse text-sm">
        <thead className="whitespace-nowrap text-xs text-muted">
          <tr className="border-b border-line">
            <th scope="col" className="w-8 py-2 pl-4 text-left font-medium sm:pl-5">#</th>
            <th scope="col" className="px-3 py-2 text-left font-medium">Modello</th>
            <th scope="col" className="px-3 py-2 text-left font-medium" title="Errore medio assoluto sulla temperatura">
              Errore medio temp.
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium" title="Media degli errori con segno: positivo = prevede troppo caldo">
              Tendenza
            </th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Errore max</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Pioggia</th>
            <th scope="col" className="px-3 py-2 text-right font-medium">Vento</th>
            <th scope="col" className="py-2 pl-3 pr-4 text-right font-medium sm:pr-5">Ore</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const m = WEATHER_MODELS[r.model_id];
            const bias = r.bias_temp;
            return (
              <tr
                key={r.model_id}
                className="num whitespace-nowrap border-b border-line/60 last:border-0 hover:bg-surface-2"
                onMouseEnter={() => onHover(r.model_id)}
                onMouseLeave={() => onHover(null)}
              >
                <td className="py-2.5 pl-4 text-muted sm:pl-5">{i + 1}</td>
                <td className="whitespace-nowrap px-3 py-2.5 font-sans">
                  <span className="mr-2 inline-block h-[3px] w-3 rounded-full align-middle" style={{ background: m?.color }} />
                  <span className={cx(i === 0 && 'font-semibold')}>{m?.shortName ?? r.model_id}</span>
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-3">
                    <span className="w-12 text-right">±{n(r.mae_temp, 2)}°</span>
                    <span className="relative hidden h-1.5 w-28 rounded-full bg-line sm:block">
                      <span
                        className={cx('absolute inset-y-0 left-0 rounded-full', i === 0 ? 'bg-good' : 'bg-ink-2')}
                        style={{ width: `${Math.max(3, (r.mae_temp / worst) * 100)}%` }}
                      />
                    </span>
                  </div>
                </td>
                <td className={cx('px-3 py-2.5 text-right', Math.abs(bias) < 0.3 ? 'text-muted' : bias > 0 ? 'text-bad' : 'text-accent')}>
                  {bias > 0 ? '+' : ''}
                  {n(bias)}°
                  <span className="ml-1 font-sans text-xs text-muted">
                    {Math.abs(bias) < 0.3 ? '' : bias > 0 ? 'caldo' : 'freddo'}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right text-ink-2">{n(r.max_error_temp)}°</td>
                <td className="px-3 py-2.5 text-right text-ink-2">±{n(r.mae_precip, 2)} mm</td>
                <td className="px-3 py-2.5 text-right text-ink-2">±{n(r.mae_wind)} km/h</td>
                <td className="py-2.5 pl-3 pr-4 text-right text-muted sm:pr-5">{r.sample_count}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};
