import React, { useMemo, useRef } from 'react';
import { Line } from 'react-chartjs-2';
import type { Chart as ChartInstance, ChartData, ChartOptions } from 'chart.js';
import type { HourlySpreadData, WeatherModelId, WeatherVariable } from '../types/weather';
import { WEATHER_MODELS, WEATHER_VARIABLES } from '../constants/models';
import { baseOptions, markersPlugin, type MarkerOptions } from '../lib/chart';
import { useChartTheme, withAlpha } from '../lib/theme';
import { dayHour } from '../lib/time';

interface Props {
  points: HourlySpreadData[];
  /** absolute index of points[0] in the forecast */
  offset: number;
  models: WeatherModelId[];
  variable: WeatherVariable;
  nowIndex: number;
  selectedIndex: number;
  onSelectIndex: (absIndex: number) => void;
  highlight: WeatherModelId | null;
}

export const ForecastChart: React.FC<Props> = ({
  points,
  offset,
  models,
  variable,
  nowIndex,
  selectedIndex,
  onSelectIndex,
  highlight
}) => {
  const theme = useChartTheme();
  const ref = useRef<ChartInstance<'line'>>(null);
  const labels = useMemo(() => points.map((p) => p.time), [points]);
  const unit = WEATHER_VARIABLES[variable].unit;
  const stepped = variable === 'precipitation';

  const data: ChartData<'line'> = useMemo(() => {
    const ds: ChartData<'line'>['datasets'] = [];
    ds.push({
      label: 'max',
      data: points.map((p) => p.max),
      borderWidth: 0,
      pointRadius: 0,
      fill: false,
      stepped,
      order: 3,
      isBand: true
    } as never);
    ds.push({
      label: 'min',
      data: points.map((p) => p.min),
      borderWidth: 0,
      pointRadius: 0,
      backgroundColor: theme.band,
      fill: '-1',
      stepped,
      order: 3,
      isBand: true
    } as never);
    models.forEach((m) => {
      const info = WEATHER_MODELS[m];
      const dim = highlight !== null && highlight !== m;
      ds.push({
        label: info.shortName,
        data: points.map((p) => p.modelValues[m] ?? null),
        borderColor: dim ? withAlpha(info.color, 0.15) : info.color,
        backgroundColor: info.color,
        borderWidth: highlight === m ? 2.25 : 1.25,
        pointRadius: 0,
        pointHoverRadius: 3,
        tension: stepped ? 0 : 0.3,
        stepped,
        spanGaps: true,
        order: highlight === m ? 0 : 2
      });
    });
    ds.push({
      label: 'Media',
      data: points.map((p) => p.consensus),
      borderColor: theme.ink,
      backgroundColor: theme.ink,
      borderWidth: 2.5,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: stepped ? 0 : 0.3,
      stepped,
      spanGaps: true,
      order: 1
    });
    return { labels, datasets: ds };
  }, [points, models, labels, theme, stepped, highlight]);

  const options: ChartOptions<'line'> = useMemo(() => {
    const o = baseOptions(theme, labels, unit, (i) => dayHour(labels[i]));
    (o.plugins as Record<string, unknown>).markers = {
      now: nowIndex - offset,
      selected: selectedIndex - offset,
      theme
    } satisfies MarkerOptions;
    if (variable === 'precipitation') {
      o.scales!.y = { ...o.scales!.y, beginAtZero: true, suggestedMax: 1 };
    }
    o.onClick = (e, _els, chart) => {
      if (!e.native) return;
      const hit = chart.getElementsAtEventForMode(e.native, 'index', { intersect: false }, false);
      if (hit.length) onSelectIndex(hit[0].index + offset);
    };
    return o;
  }, [theme, labels, unit, nowIndex, selectedIndex, offset, variable, onSelectIndex]);

  return (
    <div className="h-[300px] sm:h-[380px]">
      <Line ref={ref} data={data} options={options} plugins={[markersPlugin]} />
    </div>
  );
};
