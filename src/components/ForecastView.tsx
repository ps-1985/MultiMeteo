import React, { useMemo, useState } from 'react';
import type { CustomTimeWindow, MultiModelForecast, TimeHorizon, WeatherModelId, WeatherVariable } from '../types/weather';
import { WEATHER_VARIABLES } from '../constants/models';
import { formatDuration } from '../lib/time';
import { DailyOutlook } from './DailyOutlook';
import { ForecastChart } from './ForecastChart';
import { HourlyTable } from './HourlyTable';
import { ModelLegend } from './ModelLegend';
import { NowSummary } from './NowSummary';
import { WindowDialog } from './WindowDialog';
import { Section, Segmented } from './ui';

interface Props {
  forecast: MultiModelForecast; // already filtered to enabled models
  available: WeatherModelId[];
  enabled: WeatherModelId[];
  onToggleModel: (m: WeatherModelId) => void;
  onSetModels: (m: WeatherModelId[]) => void;
  nowIndex: number;
  selectedIndex: number;
  onSelectIndex: (i: number) => void;
  horizon: TimeHorizon;
  onChangeHorizon: (h: TimeHorizon) => void;
  customWindow: CustomTimeWindow;
  onChangeCustomWindow: (w: CustomTimeWindow) => void;
}

const HOURS: Record<Exclude<TimeHorizon, 'custom'>, number> = { '24h': 24, '48h': 48, '72h': 72, '7d': 168 };
const VARIABLES = Object.values(WEATHER_VARIABLES);

export const ForecastView: React.FC<Props> = (props) => {
  const { forecast, nowIndex, selectedIndex, onSelectIndex, horizon, customWindow } = props;
  const [variable, setVariable] = useState<WeatherVariable>('temperature_2m');
  const [highlight, setHighlight] = useState<WeatherModelId | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const all = forecast.hourly[variable];

  // Visible window: from "now" for the presets, or the chosen range.
  const { points, offset } = useMemo(() => {
    if (horizon === 'custom' && customWindow.mode === 'range' && customWindow.startDate && customWindow.endDate) {
      const s = all.findIndex((p) => p.time >= customWindow.startDate!);
      if (s >= 0) {
        const pts = all.slice(s).filter((p) => p.time <= customWindow.endDate!);
        if (pts.length) return { points: pts, offset: s };
      }
    }
    const hours = horizon === 'custom' ? customWindow.hours ?? 96 : HOURS[horizon];
    return { points: all.slice(nowIndex, nowIndex + hours + 1), offset: nowIndex };
  }, [all, horizon, customWindow, nowIndex]);

  const customLabel =
    horizon === 'custom'
      ? customWindow.mode === 'range'
        ? 'Date scelte'
        : formatDuration(customWindow.hours ?? 96)
      : 'Altro…';

  const first = forecast.timestamps[0];
  const last = forecast.timestamps[forecast.timestamps.length - 1];

  return (
    <div className="space-y-6">
      <NowSummary forecast={forecast} index={selectedIndex} nowIndex={nowIndex} onBackToNow={() => onSelectIndex(nowIndex)} />

      <Section>
        <DailyOutlook forecast={forecast} nowIndex={nowIndex} selectedIndex={selectedIndex} onSelectIndex={onSelectIndex} />
      </Section>

      <Section
        title={
          <span className="flex items-baseline gap-2">
            Confronto modelli
            <span className="text-xs font-normal text-muted">{WEATHER_VARIABLES[variable].unit}</span>
          </span>
        }
        aside={
          <>
            <Segmented<TimeHorizon>
              ariaLabel="Periodo"
              size="sm"
              value={horizon}
              onChange={(h) => (h === 'custom' ? setDialogOpen(true) : props.onChangeHorizon(h))}
              options={[
                { value: '24h', label: '24 h' },
                { value: '48h', label: '48 h' },
                { value: '72h', label: '72 h' },
                { value: '7d', label: '7 g' },
                { value: 'custom', label: customLabel }
              ]}
            />
          </>
        }
      >
        <div className="scroll-x no-scrollbar border-b border-line px-2 sm:px-3">
          <div role="tablist" aria-label="Variabile" className="flex gap-1">
            {VARIABLES.map((v) => (
              <button
                key={v.id}
                type="button"
                role="tab"
                aria-selected={variable === v.id}
                onClick={() => setVariable(v.id)}
                title={v.description}
                className={
                  'whitespace-nowrap border-b-2 px-2.5 py-2.5 text-[13px] font-medium transition-colors ' +
                  (variable === v.id ? 'border-ink text-ink' : 'border-transparent text-muted hover:text-ink')
                }
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        <div className="px-2 pb-2 pt-4 sm:px-4">
          <ForecastChart
            points={points}
            offset={offset}
            models={forecast.activeModels}
            variable={variable}
            nowIndex={nowIndex}
            selectedIndex={selectedIndex}
            onSelectIndex={onSelectIndex}
            highlight={highlight}
          />
        </div>
        <div className="border-t border-line px-3 py-2.5 sm:px-4">
          <ModelLegend
            available={props.available}
            enabled={props.enabled}
            onToggle={props.onToggleModel}
            onSetEnabled={props.onSetModels}
            onHover={setHighlight}
          />
        </div>
      </Section>

      <Section title="Ora per ora">
        <HourlyTable
          points={points}
          offset={offset}
          models={forecast.activeModels}
          variable={variable}
          selectedIndex={selectedIndex}
          onSelectIndex={onSelectIndex}
        />
      </Section>

      {dialogOpen && (
        <WindowDialog
          open
          title="Periodo personalizzato"
          onClose={() => setDialogOpen(false)}
          initial={customWindow}
          maxHours={16 * 24}
          minDate={first}
          maxDate={last}
          onApply={(w) => {
            props.onChangeCustomWindow(w);
            props.onChangeHorizon('custom');
          }}
        />
      )}
    </div>
  );
};
