import React, { useMemo } from 'react';
import { Line } from 'react-chartjs-2';
import type { ChartData, ChartOptions } from 'chart.js';
import type { VerificationTimelinePoint } from '../types/verification';
import type { WeatherModelId } from '../types/weather';
import { WEATHER_MODELS } from '../constants/models';
import { baseOptions, markersPlugin, type MarkerOptions } from '../lib/chart';
import { useChartTheme, withAlpha } from '../lib/theme';
import { dayHour } from '../lib/time';

export type VerifVariable = 'temperature_2m' | 'precipitation' | 'wind_speed_10m';

export const VERIF_UNIT: Record<VerifVariable, string> = {
  temperature_2m: '°C',
  precipitation: 'mm',
  wind_speed_10m: 'km/h'
};

interface Props {
  timeline: VerificationTimelinePoint[];
  variable: VerifVariable;
  nowIndex: number;
  highlight: WeatherModelId | null;
  models: WeatherModelId[];
}

export const VerificationChart: React.FC<Props> = ({ timeline, variable, nowIndex, highlight, models }) => {
  const theme = useChartTheme();
  const labels = useMemo(() => timeline.map((t) => t.time), [timeline]);
  const stepped = variable === 'precipitation';

  const data: ChartData<'line'> = useMemo(() => {
    const ds: ChartData<'line'>['datasets'] = models.map((m) => {
      const info = WEATHER_MODELS[m];
      const dim = highlight !== null && highlight !== m;
      return {
        label: info?.shortName ?? m,
        data: timeline.map((t) => t.models[m]?.[variable] ?? null),
        borderColor: dim ? withAlpha(info.color, 0.15) : info.color,
        backgroundColor: info.color,
        borderWidth: highlight === m ? 2.25 : 1.25,
        pointRadius: 0,
        pointHoverRadius: 3,
        tension: stepped ? 0 : 0.3,
        stepped,
        spanGaps: true,
        order: highlight === m ? 0 : 2
      };
    });
    ds.push({
      label: 'Osservato',
      data: timeline.map((t) => t.actual?.[variable] ?? null),
      borderColor: theme.ink,
      backgroundColor: theme.ink,
      borderWidth: 2.75,
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: stepped ? 0 : 0.3,
      stepped,
      spanGaps: false,
      order: 1
    });
    return { labels, datasets: ds };
  }, [timeline, labels, variable, theme, stepped, highlight, models]);

  const options: ChartOptions<'line'> = useMemo(() => {
    const o = baseOptions(theme, labels, VERIF_UNIT[variable], (i) => dayHour(labels[i]));
    (o.plugins as Record<string, unknown>).markers = { now: nowIndex, selected: -1, shadeFuture: true, theme } satisfies MarkerOptions;
    if (variable !== 'temperature_2m') o.scales!.y = { ...o.scales!.y, beginAtZero: true };
    return o;
  }, [theme, labels, variable, nowIndex]);

  return (
    <div className="h-[300px] sm:h-[360px]">
      <Line data={data} options={options} plugins={[markersPlugin]} />
    </div>
  );
};
