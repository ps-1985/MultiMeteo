import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Filler
} from 'chart.js';
import type { Chart, ChartOptions, Plugin, TooltipItem } from 'chart.js';
import type { ChartTheme } from './theme';
import { dayShort, parts } from './time';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);
ChartJS.defaults.font.family = "'Geist Variable', ui-sans-serif, system-ui, sans-serif";

export interface MarkerOptions {
  /** index (within the chart's labels) of "now"; -1 to hide */
  now: number;
  /** index of the selected hour; -1 to hide */
  selected: number;
  /** shade everything after "now" (verification: future = forecast only) */
  shadeFuture?: boolean;
  theme: ChartTheme;
}

/**
 * Draws the "now" and "selected hour" guides plus the hover crosshair.
 * Options are passed through chart.options.plugins.markers.
 */
export const markersPlugin: Plugin<'line'> = {
  id: 'markers',
  beforeDatasetsDraw(chart: Chart) {
    const o = (chart.options.plugins as Record<string, unknown>).markers as MarkerOptions | undefined;
    if (!o || !o.shadeFuture || o.now < 0) return;
    const { ctx, chartArea } = chart;
    const x = chart.scales.x.getPixelForValue(o.now);
    if (x >= chartArea.right) return;
    ctx.save();
    ctx.fillStyle = o.theme.band;
    ctx.fillRect(x, chartArea.top, chartArea.right - x, chartArea.bottom - chartArea.top);
    ctx.restore();
  },
  afterDatasetsDraw(chart: Chart) {
    const o = (chart.options.plugins as Record<string, unknown>).markers as MarkerOptions | undefined;
    if (!o) return;
    const { ctx, chartArea } = chart;
    const line = (idx: number, color: string, dash: number[], width: number, label?: string) => {
      if (idx < 0) return;
      const x = chart.scales.x.getPixelForValue(idx);
      if (x < chartArea.left - 1 || x > chartArea.right + 1) return;
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash(dash);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      if (label) {
        ctx.setLineDash([]);
        ctx.font = "500 11px 'Geist Variable', sans-serif";
        ctx.fillStyle = color;
        ctx.textAlign = x > chartArea.right - 40 ? 'right' : 'left';
        ctx.fillText(label, x + (ctx.textAlign === 'right' ? -4 : 4), chartArea.top + 11);
      }
      ctx.restore();
    };
    line(o.now, o.theme.muted, [3, 3], 1, 'ora');
    if (o.selected !== o.now) line(o.selected, o.theme.ink, [], 1);

    const active = chart.tooltip?.getActiveElements?.() ?? [];
    if (active.length) line(active[0].index, o.theme.muted, [], 0.75);
  }
};

/**
 * Axis labels: the day at midnight, and a few hours in between when there is
 * room. Density follows the chart's actual width, so phones stay readable.
 */
export function timeTick(labels: string[]) {
  const n = labels.length;
  return function (this: { width: number }, _: unknown, index: number): string {
    const ts = labels[index];
    if (!ts) return '';
    const pxPerHour = (this.width || 600) / Math.max(1, n);
    const every = [3, 6, 12].find((e) => e * pxPerHour >= 34) ?? 24;
    const dayStep = 24 * pxPerHour >= 48 ? 1 : 24 * pxPerHour >= 24 ? 2 : 4;
    const p = parts(ts);
    if (index === 0) return dayShort(ts);
    const firstGap = Math.max(every, Math.ceil(44 / pxPerHour)); // keep clear of the first label
    if (index < firstGap) return '';
    if (p.h === 0) {
      const dayIndex = Math.round((index - (24 - parts(labels[0]).h)) / 24);
      return dayIndex % dayStep === 0 ? dayShort(ts) : '';
    }
    if (every >= 24) return '';
    if (p.h > 24 - Math.ceil(30 / pxPerHour)) return ''; // and of the next midnight
    return p.h % every === 0 ? String(p.h).padStart(2, '0') : '';
  };
}

export function baseOptions(theme: ChartTheme, labels: string[], unit: string, title: (i: number) => string): ChartOptions<'line'> {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'index', intersect: false },
    layout: { padding: { top: 4, right: 4 } },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: theme.surface,
        titleColor: theme.ink,
        bodyColor: theme.ink2,
        borderColor: theme.line,
        borderWidth: 1,
        cornerRadius: 6,
        padding: 10,
        boxWidth: 8,
        boxHeight: 8,
        boxPadding: 4,
        usePointStyle: true,
        titleFont: { weight: 600, size: 12 },
        bodyFont: { family: "'Geist Mono Variable', ui-monospace, monospace", size: 11.5 },
        caretSize: 0,
        caretPadding: 12,
        filter: (item: TooltipItem<'line'>) => !(item.dataset as { isBand?: boolean }).isBand && item.parsed.y !== null,
        itemSort: (a: TooltipItem<'line'>, b: TooltipItem<'line'>) => (b.parsed.y ?? 0) - (a.parsed.y ?? 0),
        callbacks: {
          title: (items: TooltipItem<'line'>[]) => (items.length ? title(items[0].dataIndex) : ''),
          label: (item: TooltipItem<'line'>) => ` ${item.dataset.label}  ${item.parsed.y} ${unit}`
        }
      }
    },
    scales: {
      x: {
        grid: { display: false },
        border: { color: theme.line },
        ticks: {
          color: theme.muted,
          font: { size: 11 },
          autoSkip: false,
          maxRotation: 0,
          callback: timeTick(labels)
        }
      },
      y: {
        grid: { color: theme.grid },
        border: { display: false },
        ticks: {
          color: theme.muted,
          font: { family: "'Geist Mono Variable', ui-monospace, monospace", size: 11 },
          maxTicksLimit: 6,
          padding: 6
        }
      }
    }
  };
}
