import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { CustomTimeWindow } from '../types/weather';
import { formatDuration } from '../lib/time';
import { Segmented } from './ui';

interface Props {
  open: boolean;
  onClose: () => void;
  onApply: (w: CustomTimeWindow) => void;
  title: string;
  initial?: CustomTimeWindow;
  maxHours: number;
  /** bounds for the date-range mode, "YYYY-MM-DDTHH:mm" */
  minDate?: string;
  maxDate?: string;
  /** hide the duration tab (date range only) */
  rangeOnly?: boolean;
}

const toInput = (ts?: string) => (ts ? ts.slice(0, 16) : '');

export const WindowDialog: React.FC<Props> = ({ open, onClose, onApply, title, initial, maxHours, minDate, maxDate, rangeOnly }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<'duration' | 'range'>(rangeOnly ? 'range' : initial?.mode ?? 'duration');
  const [amount, setAmount] = useState(() => {
    const h = initial?.hours ?? 96;
    return h % 24 === 0 ? h / 24 : h;
  });
  const [unit, setUnit] = useState<'h' | 'd'>(() => ((initial?.hours ?? 96) % 24 === 0 ? 'd' : 'h'));
  const [start, setStart] = useState(toInput(initial?.startDate ?? minDate));
  const [end, setEnd] = useState(toInput(initial?.endDate ?? maxDate));

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const hours = unit === 'd' ? amount * 24 : amount;
  const durationValid = Number.isFinite(hours) && hours >= 1 && hours <= maxHours;
  const rangeValid = Boolean(start && end && start < end);
  const valid = mode === 'duration' ? durationValid : rangeValid;

  const apply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    if (mode === 'duration') onApply({ mode: 'duration', hours });
    else {
      const h = Math.round((new Date(end).getTime() - new Date(start).getTime()) / 3_600_000);
      onApply({ mode: 'range', hours: h, startDate: start.slice(0, 13) + ':00', endDate: end.slice(0, 13) + ':00' });
    }
    onClose();
  };

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(420px,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/30"
    >
      <form onSubmit={apply}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 className="text-sm font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Chiudi" className="text-muted hover:text-ink">
            <X className="size-4" />
          </button>
        </div>

        <div className="space-y-5 px-5 py-5">
          {!rangeOnly && (
            <Segmented
              ariaLabel="Tipo di intervallo"
              value={mode}
              onChange={setMode}
              options={[
                { value: 'duration', label: 'Durata' },
                { value: 'range', label: 'Date' }
              ]}
            />
          )}

          {mode === 'duration' ? (
            <div>
              <label className="text-xs text-muted" htmlFor="win-amount">
                Mostra le prossime
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  id="win-amount"
                  type="number"
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(Number(e.target.value))}
                  className="num h-9 w-24 rounded-md border border-line bg-bg px-2.5 text-sm outline-none focus:border-line-strong"
                />
                <Segmented
                  ariaLabel="Unità"
                  value={unit}
                  onChange={setUnit}
                  options={[
                    { value: 'h', label: 'ore' },
                    { value: 'd', label: 'giorni' }
                  ]}
                />
              </div>
              <p className={durationValid ? 'mt-2 text-xs text-muted' : 'mt-2 text-xs text-bad'}>
                {durationValid ? formatDuration(hours) : `Da 1 ora a ${formatDuration(maxHours)}.`}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-muted">
                Dal
                <input
                  type="datetime-local"
                  step={3600}
                  value={start}
                  min={toInput(minDate)}
                  max={toInput(maxDate)}
                  onChange={(e) => setStart(e.target.value)}
                  className="num mt-1.5 h-9 w-full rounded-md border border-line bg-bg px-2 text-sm text-ink outline-none focus:border-line-strong"
                />
              </label>
              <label className="text-xs text-muted">
                Al
                <input
                  type="datetime-local"
                  step={3600}
                  value={end}
                  min={toInput(minDate)}
                  max={toInput(maxDate)}
                  onChange={(e) => setEnd(e.target.value)}
                  className="num mt-1.5 h-9 w-full rounded-md border border-line bg-bg px-2 text-sm text-ink outline-none focus:border-line-strong"
                />
              </label>
              {!rangeValid && start && end && <p className="col-span-2 text-xs text-bad">La data di fine deve seguire quella di inizio.</p>}
            </div>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-sm text-muted hover:text-ink">
            Annulla
          </button>
          <button type="submit" disabled={!valid} className="rounded-md bg-ink px-3 py-1.5 text-sm font-medium text-bg disabled:opacity-40">
            Applica
          </button>
        </div>
      </form>
    </dialog>
  );
};
