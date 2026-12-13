import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, RotateCw, Trash2 } from 'lucide-react';
import type { FavoriteItem, VerificationResponse } from '../types/verification';
import type { CustomTimeWindow, WeatherModelId } from '../types/weather';
import { MODEL_LIST, WEATHER_MODELS } from '../constants/models';
import { getVerificationData, removeFavorite, triggerManualSync } from '../services/verificationApi';
import { dayHour } from '../lib/time';
import { Leaderboard } from './Leaderboard';
import { VerificationChart, type VerifVariable } from './VerificationChart';
import { WindowDialog } from './WindowDialog';
import { Notice, Section, Segmented, Spinner, TextButton, cx } from './ui';

interface Props {
  favorites: FavoriteItem[];
  favoritesError: string | null;
  favoritesLoading: boolean;
  onReloadFavorites: () => Promise<void>;
  onOpenForecast: (fav: FavoriteItem) => void;
}

const PAST = [24, 48, 72, 168];
const FUTURE = [0, 24, 48, 72, 168];
const short = (h: number) => (h === 0 ? 'no' : h % 24 === 0 && h > 72 ? `${h / 24} g` : `${h} h`);

export const VerificationView: React.FC<Props> = ({ favorites, favoritesError, favoritesLoading, onReloadFavorites, onOpenForecast }) => {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [past, setPast] = useState(48);
  const [future, setFuture] = useState(72);
  const [range, setRange] = useState<CustomTimeWindow | null>(null);
  const [variable, setVariable] = useState<VerifVariable>('temperature_2m');
  const [data, setData] = useState<VerificationResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [highlight, setHighlight] = useState<WeatherModelId | null>(null);

  const selected = favorites.find((f) => f.id === selectedId) ?? favorites[0] ?? null;

  const load = useCallback(async () => {
    if (!selected) return;
    setLoading(true);
    setError(null);
    try {
      const d = await getVerificationData(
        selected.id,
        range ? { startTime: range.startDate, endTime: range.endDate } : { pastHours: past, futureHours: future }
      );
      setData(d);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [selected?.id, past, future, range]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  const timeline = useMemo(() => {
    const t = data?.timeline ?? [];
    return range?.endDate ? t.filter((p) => p.time <= range.endDate!) : t;
  }, [data, range]);

  const nowIndex = useMemo(() => {
    if (!timeline.length) return -1;
    const f = timeline.findIndex((p) => p.isFuture);
    return f === -1 ? timeline.length - 1 : Math.max(0, f - 1);
  }, [timeline]);

  const models = useMemo(() => {
    const present = new Set<string>();
    timeline.forEach((t) => Object.keys(t.models).forEach((m) => present.add(m)));
    return MODEL_LIST.map((m) => m.id).filter((m) => present.has(m));
  }, [timeline]);

  const sync = async () => {
    setSyncing(true);
    try {
      await triggerManualSync();
      await onReloadFavorites();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSyncing(false);
    }
  };

  const remove = async (fav: FavoriteItem) => {
    if (!confirm(`Smettere di monitorare ${fav.name} sul server?`)) return;
    try {
      await removeFavorite(fav.id);
      if (selectedId === fav.id) setSelectedId(null);
      await onReloadFavorites();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (favoritesLoading && favorites.length === 0) {
    return (
      <div className="flex items-center gap-3 py-16 text-sm text-muted">
        <Spinner /> Carico le località monitorate…
      </div>
    );
  }

  if (favoritesError) {
    return (
      <div className="space-y-4">
        <Intro />
        <Notice tone="bad" action={<TextButton onClick={onReloadFavorites}><RotateCw className="size-3.5" />Riprova</TextButton>}>
          <p className="font-medium">{favoritesError}</p>
          <p className="mt-0.5 text-muted">La verifica usa i dati raccolti dal server MultiMeteo, che al momento non è disponibile. Le previsioni funzionano comunque.</p>
        </Notice>
      </div>
    );
  }

  if (!selected) {
    return (
      <div className="space-y-4">
        <Intro />
        <Notice>
          Nessuna località monitorata. Apri una località in <span className="font-medium text-ink">Previsione</span> e premi la stella: il server
          inizierà a registrare previsioni e dati osservati ogni ora.
        </Notice>
      </div>
    );
  }

  const periodLabel = range ? 'Date scelte' : 'Date…';

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* Località */}
      <aside className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-muted">Località monitorate</h2>
          <button
            type="button"
            onClick={sync}
            disabled={syncing}
            title="Scarica ora gli ultimi dati sul server"
            className="inline-flex items-center gap-1 text-xs text-muted hover:text-ink disabled:opacity-50"
          >
            <RotateCw className={cx('size-3', syncing && 'animate-spin')} />
            {syncing ? 'Aggiorno…' : 'Aggiorna'}
          </button>
        </div>
        <ul className="scroll-x no-scrollbar -mx-4 flex gap-2 px-4 lg:mx-0 lg:block lg:space-y-px lg:px-0">
          {favorites.map((f) => {
            const active = f.id === selected.id;
            const best = f.topModel ? WEATHER_MODELS[f.topModel.model_id] : null;
            return (
              <li key={f.id} className="shrink-0">
                <button
                  type="button"
                  onClick={() => setSelectedId(f.id)}
                  aria-current={active}
                  className={cx(
                    'w-full rounded-md border px-3 py-2 text-left transition-colors lg:border-transparent',
                    active ? 'border-line-strong bg-surface lg:border-line' : 'border-line hover:bg-surface-2'
                  )}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium">{f.name}</span>
                    {f.latestObservation?.temperature_2m !== null && f.latestObservation?.temperature_2m !== undefined && (
                      <span className="num text-sm text-ink-2">{f.latestObservation.temperature_2m.toFixed(1)}°</span>
                    )}
                  </div>
                  <div className="mt-0.5 whitespace-nowrap text-xs text-muted">
                    {best ? (
                      <>
                        più preciso: <span className="text-ink-2">{best.shortName}</span>{' '}
                        <span className="num">±{f.topModel!.mae_temp.toFixed(1)}°</span>
                      </>
                    ) : (
                      'dati insufficienti'
                    )}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Dettaglio */}
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{selected.name}</h1>
            <p className="mt-1 text-sm text-muted">
              Cosa avevano previsto i modelli e cosa è successo davvero.
              {data?.nowLocal && <> Ora locale <span className="num">{dayHour(data.nowLocal)}</span>.</>}
            </p>
          </div>
          <div className="flex items-center gap-1">
            <TextButton onClick={() => onOpenForecast(selected)}>
              Previsione <ArrowUpRight className="size-3.5" />
            </TextButton>
            <TextButton onClick={() => remove(selected)} className="hover:text-bad" title="Smetti di monitorare">
              <Trash2 className="size-3.5" /> Rimuovi
            </TextButton>
          </div>
        </div>

        {error && (
          <Notice tone="bad" action={<TextButton onClick={load}><RotateCw className="size-3.5" />Riprova</TextButton>}>
            {error}
          </Notice>
        )}

        <Section
          title={
            <span className="flex items-center gap-2">
              Previsto e osservato {loading && <Spinner className="size-3" />}
            </span>
          }
          aside={
            <Segmented<VerifVariable>
              ariaLabel="Variabile"
              size="sm"
              value={variable}
              onChange={setVariable}
              options={[
                { value: 'temperature_2m', label: 'Temperatura' },
                { value: 'precipitation', label: 'Pioggia' },
                { value: 'wind_speed_10m', label: 'Vento' }
              ]}
            />
          }
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-4 py-2.5 sm:px-5">
            <div className="flex items-center gap-2 text-xs text-muted">
              Indietro
              <Segmented<number>
                ariaLabel="Ore passate"
                size="sm"
                value={range ? null : past}
                onChange={(v) => {
                  setRange(null);
                  setPast(v);
                }}
                options={PAST.map((h) => ({ value: h, label: short(h) }))}
              />
            </div>
            <div className="flex items-center gap-2 text-xs text-muted">
              Avanti
              <Segmented<number>
                ariaLabel="Ore future"
                size="sm"
                value={range ? null : future}
                onChange={(v) => {
                  setRange(null);
                  setFuture(v);
                }}
                options={FUTURE.map((h) => ({ value: h, label: short(h) }))}
              />
            </div>
            <button
              type="button"
              onClick={() => setRangeOpen(true)}
              className={cx(
                'rounded-md px-2 py-1 text-xs font-medium',
                range ? 'bg-ink text-bg' : 'text-muted underline decoration-line-strong underline-offset-4 hover:text-ink'
              )}
            >
              {periodLabel}
            </button>
          </div>

          <div className="px-2 pb-2 pt-4 sm:px-4">
            {timeline.length > 0 ? (
              <VerificationChart timeline={timeline} variable={variable} nowIndex={nowIndex} highlight={highlight} models={models} />
            ) : (
              !loading && <p className="px-2 py-16 text-center text-sm text-muted">Nessun dato registrato in questo periodo.</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-xs sm:px-5">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <span className="h-[3px] w-4 rounded-full bg-ink" /> Osservato
            </span>
            {models.map((m) => (
              <span
                key={m}
                className="inline-flex cursor-default items-center gap-1.5 text-ink-2"
                onMouseEnter={() => setHighlight(m)}
                onMouseLeave={() => setHighlight(null)}
              >
                <span className="h-[3px] w-3 rounded-full" style={{ background: WEATHER_MODELS[m].color }} />
                {WEATHER_MODELS[m].shortName}
              </span>
            ))}
            <span className="ml-auto inline-flex items-center gap-1.5 text-muted">
              <span className="h-2.5 w-4 rounded-[2px] bg-[var(--band)]" /> solo previsione
            </span>
          </div>
        </Section>

        <Section
          title="Chi ha sbagliato di meno"
          aside={<span className="text-xs text-muted">sulle ore già passate del periodo</span>}
        >
          <Leaderboard rows={data?.leaderboard ?? []} onHover={setHighlight} />
        </Section>
      </div>

      {rangeOpen && (
        <WindowDialog
          open
          rangeOnly
          title="Periodo da confrontare"
          initial={range ?? undefined}
          maxHours={24 * 30}
          minDate={data?.timeline[0]?.time}
          maxDate={data?.timeline[data.timeline.length - 1]?.time}
          onClose={() => setRangeOpen(false)}
          onApply={(w) => setRange(w)}
        />
      )}
    </div>
  );
};

function Intro() {
  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Verifica</h1>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Per le località monitorate il server registra ogni ora le previsioni di ogni modello e i valori osservati, così puoi vedere quale modello
        sbaglia di meno in quel posto.
      </p>
    </div>
  );
}
