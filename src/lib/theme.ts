import { useEffect, useState } from 'react';

export interface ChartTheme {
  ink: string;
  ink2: string;
  muted: string;
  line: string;
  grid: string;
  band: string;
  surface: string;
  accent: string;
  good: string;
  dark: boolean;
}

function read(): ChartTheme {
  const s = getComputedStyle(document.documentElement);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return {
    ink: v('--ink'),
    ink2: v('--ink-2'),
    muted: v('--muted'),
    line: v('--line'),
    grid: v('--grid'),
    band: v('--band'),
    surface: v('--surface'),
    accent: v('--accent'),
    good: v('--good'),
    dark: window.matchMedia('(prefers-color-scheme: dark)').matches
  };
}

/** Colours for canvas charts, kept in step with the OS light/dark setting. */
export function useChartTheme(): ChartTheme {
  const [theme, setTheme] = useState<ChartTheme>(read);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setTheme(read());
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return theme;
}

/** Hex colour with alpha, for muted series. */
export function withAlpha(hex: string, alpha: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
