/**
 * Open-Meteo returns naive local timestamps ("2026-12-13T10:00") in the
 * location's timezone. We keep them as strings and only read their parts, so
 * the browser's own timezone never shifts them.
 */

const WEEKDAYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const WEEKDAYS_LONG = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];

export interface TimeParts {
  y: number;
  m: number; // 1-12
  d: number;
  h: number;
  weekday: number; // 0 = domenica
}

export function parts(ts: string): TimeParts {
  const y = Number(ts.slice(0, 4));
  const m = Number(ts.slice(5, 7));
  const d = Number(ts.slice(8, 10));
  const h = Number(ts.slice(11, 13)) || 0;
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { y, m, d, h, weekday };
}

export const dayKey = (ts: string) => ts.slice(0, 10);
export const hourLabel = (ts: string) => ts.slice(11, 16);

export function dayShort(ts: string): string {
  const p = parts(ts);
  return `${WEEKDAYS[p.weekday]} ${p.d}`;
}

export function dayLong(ts: string): string {
  const p = parts(ts);
  return `${WEEKDAYS_LONG[p.weekday]} ${p.d} ${MONTHS[p.m - 1]}`;
}

export function dayHour(ts: string): string {
  return `${dayShort(ts)}, ${hourLabel(ts)}`;
}

/** Current wall-clock time at the location, as "YYYY-MM-DDTHH:00". */
export function localNowHour(utcOffsetSeconds?: number, timezone?: string): string {
  const now = Date.now();
  if (typeof utcOffsetSeconds === 'number') {
    return new Date(now + utcOffsetSeconds * 1000).toISOString().slice(0, 13) + ':00';
  }
  if (timezone && timezone !== 'auto') {
    try {
      const f = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hour12: false
      }).formatToParts(new Date(now));
      const get = (t: string) => f.find((x) => x.type === t)?.value ?? '00';
      const h = get('hour') === '24' ? '00' : get('hour');
      return `${get('year')}-${get('month')}-${get('day')}T${h}:00`;
    } catch {
      /* fall through */
    }
  }
  const d = new Date(now);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;
}

/** Index of the last timestamp that is not after `nowHour` (0 if all are in the future). */
export function indexOfNow(timestamps: string[], nowHour: string): number {
  let idx = 0;
  for (let i = 0; i < timestamps.length; i++) {
    if (timestamps[i] <= nowHour) idx = i;
    else break;
  }
  return idx;
}

export function formatClock(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
}

export function formatDuration(hours: number): string {
  if (hours % 24 === 0) {
    const days = hours / 24;
    return days === 1 ? '1 giorno' : `${days} giorni`;
  }
  return `${hours} ore`;
}
