import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RotateCw, Star } from 'lucide-react';
import type { CustomTimeWindow, GeoLocation, MultiModelForecast, TimeHorizon, WeatherModelId } from './types/weather';
import type { FavoriteItem } from './types/verification';
import { DEFAULT_ACTIVE_MODELS } from './constants/models';
import { fetchMultiModelForecast } from './services/api';
import {
  loadActiveModels,
  loadCachedForecast,
  loadCustomTimeWindow,
  loadStoredLocation,
  loadTimeHorizon,
  saveActiveModels,
  saveCustomTimeWindow,
  saveStoredLocation,
  saveTimeHorizon
} from './services/storage';
import { addFavorite, getFavorites, removeFavorite } from './services/verificationApi';
import { withModels } from './lib/aggregate';
import { formatClock, indexOfNow, localNowHour } from './lib/time';
import { TopBar, type View } from './components/TopBar';
import { ForecastView } from './components/ForecastView';
import { VerificationView } from './components/VerificationView';
import { Notice, Spinner, TextButton, cx } from './components/ui';

/** Days of forecast to request so the chosen window is covered. */
function daysNeeded(horizon: TimeHorizon, w: CustomTimeWindow): number {
  if (horizon !== 'custom') return 7;
  if (w.mode === 'range' && w.endDate) {
    const end = new Date(w.endDate.slice(0, 10) + 'T00:00Z').getTime();
    const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00Z').getTime();
    return Math.min(16, Math.max(7, Math.round((end - today) / 86_400_000) + 1));
  }
  return Math.min(16, Math.max(7, Math.ceil(((w.hours ?? 96) + 24) / 24)));
}

const sameLocation = (f: FavoriteItem, l: GeoLocation) =>
  Math.abs(f.latitude - l.latitude) < 0.05 && Math.abs(f.longitude - l.longitude) < 0.05;

export const App: React.FC = () => {
  const [view, setView] = useState<View>('forecast');
  const [location, setLocation] = useState<GeoLocation>(loadStoredLocation);
  const [enabled, setEnabled] = useState<WeatherModelId[]>(loadActiveModels);
  const [horizon, setHorizon] = useState<TimeHorizon>(loadTimeHorizon);
  const [customWindow, setCustomWindow] = useState<CustomTimeWindow>(loadCustomTimeWindow);
  const [selected, setSelected] = useState<number | null>(null); // null = "now"

  const [forecast, setForecast] = useState<MultiModelForecast | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false); // showing a saved forecast
  const [offline, setOffline] = useState(!navigator.onLine);

  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [favError, setFavError] = useState<string | null>(null);
  const [favLoading, setFavLoading] = useState(true);
  const [favBusy, setFavBusy] = useState(false);

  const days = daysNeeded(horizon, customWindow);

  const loadForecast = useCallback(async () => {
    setLoading(true);
    setError(null);
    const sameSpot = (f: MultiModelForecast) =>
      Math.abs(f.location.latitude - location.latitude) < 0.01 && Math.abs(f.location.longitude - location.longitude) < 0.01;
    try {
      // Always fetch every model: toggling models is then instant (see lib/aggregate).
      // On failure the service falls back to the last saved forecast.
      const data = await fetchMultiModelForecast(location, DEFAULT_ACTIVE_MODELS, days);
      if (data.isOfflineCached && !sameSpot(data)) throw new Error('Open-Meteo non risponde e non ci sono dati salvati per questa località.');
      setForecast(data);
      setStale(Boolean(data.isOfflineCached));
    } catch (e) {
      const cached = loadCachedForecast();
      if (cached && sameSpot(cached)) {
        setForecast(cached);
        setStale(true);
      } else {
        setForecast(null);
        setError((e as Error)?.message || 'Impossibile contattare Open-Meteo.');
      }
    } finally {
      setLoading(false);
    }
  }, [location, days]);

  useEffect(() => {
    loadForecast();
  }, [loadForecast]);

  const reloadFavorites = useCallback(async () => {
    setFavLoading(true);
    try {
      setFavorites(await getFavorites());
      setFavError(null);
    } catch (e) {
      setFavError((e as Error).message);
    } finally {
      setFavLoading(false);
    }
  }, []);

  useEffect(() => {
    reloadFavorites();
  }, [reloadFavorites]);

  useEffect(() => {
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const selectLocation = (loc: GeoLocation) => {
    setLocation(loc);
    saveStoredLocation(loc);
    setSelected(null);
    setView('forecast');
    window.scrollTo({ top: 0 });
  };

  const setModels = (m: WeatherModelId[]) => {
    setEnabled(m);
    saveActiveModels(m);
  };

  const toggleModel = (m: WeatherModelId) => {
    if (enabled.includes(m)) {
      const remaining = enabled.filter((x) => x !== m && forecast?.activeModels.includes(x));
      if (remaining.length === 0) return; // keep at least one
      setModels(enabled.filter((x) => x !== m));
    } else {
      setModels([...enabled, m]);
    }
  };

  const available = forecast?.activeModels ?? [];
  const shown = useMemo(() => {
    if (!forecast) return null;
    const on = enabled.filter((m) => forecast.activeModels.includes(m));
    return withModels(forecast, on.length ? on : forecast.activeModels);
  }, [forecast, enabled]);

  const nowIndex = useMemo(
    () => (forecast ? indexOfNow(forecast.timestamps, localNowHour(forecast.utcOffsetSeconds, forecast.location.timezone)) : 0),
    [forecast]
  );
  const selectedIndex = selected ?? nowIndex;

  const currentFav = favorites.find((f) => sameLocation(f, location));
  const toggleFavorite = async () => {
    setFavBusy(true);
    try {
      if (currentFav) await removeFavorite(currentFav.id);
      else await addFavorite(location);
      await reloadFavorites();
    } catch (e) {
      setFavError((e as Error).message);
    } finally {
      setFavBusy(false);
    }
  };

  const place = [location.admin1, location.country].filter(Boolean).join(', ');

  return (
    <div className="flex min-h-screen flex-col">
      <TopBar view={view} onChangeView={setView} onSelectLocation={selectLocation} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 sm:px-6 sm:pt-8">
        {view === 'forecast' ? (
          <div className="space-y-6">
            {/* Località */}
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-2xl font-semibold tracking-tight sm:text-3xl">{location.name}</h1>
                  <button
                    type="button"
                    onClick={toggleFavorite}
                    disabled={favBusy || Boolean(favError)}
                    aria-pressed={Boolean(currentFav)}
                    title={
                      favError
                        ? 'Server di verifica non disponibile'
                        : currentFav
                          ? 'Smetti di monitorare questa località'
                          : 'Monitora questa località: il server ne registrerà previsioni e osservazioni'
                    }
                    className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Star className={cx('size-[18px]', currentFav && 'fill-warn text-warn')} />
                  </button>
                </div>
                <p className="num mt-1 text-sm text-muted">
                  {place && <span className="font-sans">{place} · </span>}
                  {location.latitude.toFixed(2)}°N {location.longitude.toFixed(2)}°E
                  {location.elevation !== undefined && <> · {Math.round(location.elevation)} m</>}
                </p>
              </div>

              <div className="flex items-center gap-1 text-xs text-muted">
                {forecast?.lastUpdated && (
                  <span>
                    {stale ? 'Dati salvati delle ' : 'Aggiornato alle '}
                    <span className="num">{formatClock(forecast.lastUpdated)}</span>
                  </span>
                )}
                <TextButton onClick={loadForecast} disabled={loading} aria-label="Aggiorna" title="Aggiorna">
                  <RotateCw className={cx('size-3.5', loading && 'animate-spin')} />
                </TextButton>
              </div>
            </div>

            {favorites.length > 0 && (
              <nav aria-label="Località monitorate" className="scroll-x no-scrollbar -mx-4 flex gap-1.5 px-4 sm:mx-0 sm:flex-wrap sm:px-0">
                {favorites.map((f) => {
                  const active = sameLocation(f, location);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() =>
                        selectLocation({ id: f.id, name: f.name, latitude: f.latitude, longitude: f.longitude, country: f.country, timezone: f.timezone || 'auto' })
                      }
                      className={cx(
                        'shrink-0 rounded-full border px-3 py-1 text-[13px] transition-colors',
                        active ? 'border-ink bg-ink text-bg' : 'border-line bg-surface text-ink-2 hover:border-line-strong hover:text-ink'
                      )}
                    >
                      {f.name}
                    </button>
                  );
                })}
              </nav>
            )}

            {stale && forecast && (
              <Notice tone="warn" action={<TextButton onClick={loadForecast}><RotateCw className="size-3.5" />Riprova</TextButton>}>
                {offline ? 'Sei offline' : 'Open-Meteo non risponde'}: stai vedendo la previsione scaricata alle{' '}
                <span className="num">{formatClock(forecast.lastUpdated)}</span>.
              </Notice>
            )}

            {error && !forecast && (
              <Notice tone="bad" action={<TextButton onClick={loadForecast}><RotateCw className="size-3.5" />Riprova</TextButton>}>
                <p className="font-medium">Previsioni non disponibili</p>
                <p className="mt-0.5 text-muted">{error}</p>
              </Notice>
            )}

            {!forecast && loading && (
              <div className="flex items-center gap-3 py-24 text-sm text-muted">
                <Spinner /> Scarico le previsioni dei modelli…
              </div>
            )}

            {shown && (
              <div className={cx('transition-opacity', loading && 'opacity-60')}>
                <ForecastView
                  forecast={shown}
                  available={available}
                  enabled={enabled}
                  onToggleModel={toggleModel}
                  onSetModels={setModels}
                  nowIndex={nowIndex}
                  selectedIndex={selectedIndex}
                  onSelectIndex={(i) => setSelected(i === nowIndex ? null : i)}
                  horizon={horizon}
                  onChangeHorizon={(h) => {
                    setHorizon(h);
                    saveTimeHorizon(h);
                  }}
                  customWindow={customWindow}
                  onChangeCustomWindow={(w) => {
                    setCustomWindow(w);
                    saveCustomTimeWindow(w);
                  }}
                />
              </div>
            )}
          </div>
        ) : (
          <VerificationView
            favorites={favorites}
            favoritesError={favError}
            favoritesLoading={favLoading}
            onReloadFavorites={reloadFavorites}
            onOpenForecast={(f) =>
              selectLocation({ id: f.id, name: f.name, latitude: f.latitude, longitude: f.longitude, country: f.country, timezone: f.timezone || 'auto' })
            }
          />
        )}
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-5 text-xs text-muted sm:px-6">
          <span>
            Dati{' '}
            <a href="https://open-meteo.com" className="underline decoration-line-strong underline-offset-2 hover:text-ink">
              Open-Meteo
            </a>{' '}
            (CC BY 4.0)
          </span>
          <span>ECMWF · DWD · NOAA · Météo-France · Met Office · JMA · CMC · MeteoSwiss</span>
        </div>
      </footer>
    </div>
  );
};

export default App;
