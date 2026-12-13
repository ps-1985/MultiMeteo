import React, { useEffect, useId, useRef, useState } from 'react';
import { LocateFixed, Search } from 'lucide-react';
import type { GeoLocation } from '../types/weather';
import { searchLocations } from '../services/api';
import { cx, Spinner } from './ui';

interface Props {
  onSelect: (loc: GeoLocation) => void;
}

export const LocationSearch: React.FC<Props> = ({ onSelect }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoLocation[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const t = setTimeout(async () => {
      const r = await searchLocations(q);
      if (!cancelled) {
        setResults(r);
        setActive(0);
        setSearching(false);
        setOpen(true);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [query]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const choose = (loc: GeoLocation) => {
    onSelect(loc);
    setQuery('');
    setResults([]);
    setOpen(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open || results.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => (a + 1) % results.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => (a - 1 + results.length) % results.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      choose(results[active]);
    } else if (e.key === 'Escape') {
      setOpen(false);
    }
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setGeoError('Geolocalizzazione non disponibile su questo dispositivo.');
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        setLocating(false);
        choose({
          id: Math.round(latitude * 1000 + longitude),
          name: 'La mia posizione',
          latitude,
          longitude,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'auto'
        });
      },
      () => {
        setLocating(false);
        setGeoError('Posizione non disponibile: controlla i permessi del browser.');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  return (
    <div ref={boxRef} className="relative w-full">
      <div className="flex items-center rounded-md border border-line bg-surface focus-within:border-ink">
        <Search className="ml-2.5 size-4 shrink-0 text-muted" aria-hidden />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={onKeyDown}
          placeholder="Cerca una località"
          aria-label="Cerca una località"
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          className="h-9 min-w-0 flex-1 bg-transparent px-2 text-sm outline-none focus-visible:outline-none placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
        />
        {searching && <Spinner className="mr-2 size-3.5" />}
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          title="Usa la mia posizione"
          aria-label="Usa la mia posizione"
          className="flex h-9 w-9 shrink-0 items-center justify-center border-l border-line text-muted hover:text-ink disabled:opacity-50"
        >
          {locating ? <Spinner className="size-3.5" /> : <LocateFixed className="size-4" />}
        </button>
      </div>

      {geoError && <p className="absolute top-full mt-1 text-xs text-bad">{geoError}</p>}

      {open && query.trim().length >= 2 && !searching && (
        <ul
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-30 mt-1 overflow-hidden rounded-md border border-line bg-surface py-1 shadow-lg shadow-black/5"
        >
          {results.length === 0 ? (
            <li className="px-3 py-2 text-sm text-muted">Nessun risultato per “{query.trim()}”</li>
          ) : (
            results.map((r, i) => (
              <li
                key={`${r.id}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  choose(r);
                }}
                className={cx(
                  'flex cursor-pointer items-baseline justify-between gap-3 px-3 py-2 text-sm',
                  i === active && 'bg-surface-2'
                )}
              >
                <span className="truncate">
                  <span className="font-medium">{r.name}</span>
                  <span className="text-muted">
                    {[r.admin1, r.country].filter(Boolean).length > 0 && ', '}
                    {[r.admin1, r.country].filter(Boolean).join(', ')}
                  </span>
                </span>
                {r.elevation !== undefined && <span className="num shrink-0 text-xs text-muted">{Math.round(r.elevation)} m</span>}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
};
