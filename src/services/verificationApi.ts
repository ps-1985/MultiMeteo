import type { FavoriteItem, VerificationResponse } from '../types/verification';
import type { GeoLocation } from '../types/weather';

/**
 * The telemetry server is always reached on the same origin under /api:
 * nginx proxies it in production, Vite proxies it in development.
 */
const API_BASE = '/api';

export class ApiError extends Error {}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, init);
  } catch {
    throw new ApiError('Server di verifica non raggiungibile.');
  }
  if (!res.ok) {
    let message = `Errore del server (${res.status}).`;
    if (res.status === 502 || res.status === 503 || res.status === 504) {
      message = 'Il server di verifica non risponde.';
    }
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      /* risposta non JSON, es. pagina di errore di nginx */
    }
    throw new ApiError(message);
  }
  return res.json() as Promise<T>;
}

export function getFavorites(): Promise<FavoriteItem[]> {
  return request<FavoriteItem[]>('/favorites');
}

export function addFavorite(loc: GeoLocation): Promise<FavoriteItem> {
  return request<FavoriteItem>('/favorites', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: loc.name,
      latitude: loc.latitude,
      longitude: loc.longitude,
      country: loc.country || loc.admin1 || '',
      timezone: loc.timezone || 'auto'
    })
  });
}

export async function removeFavorite(id: number): Promise<void> {
  await request(`/favorites/${id}`, { method: 'DELETE' });
}

export interface VerificationQuery {
  pastHours?: number;
  futureHours?: number;
  startTime?: string;
  endTime?: string;
}

export function getVerificationData(favoriteId: number, q: VerificationQuery): Promise<VerificationResponse> {
  const params = new URLSearchParams();
  if (q.startTime) params.set('start_time', q.startTime);
  else if (q.pastHours !== undefined) params.set('past_hours', String(q.pastHours));
  if (q.endTime) params.set('end_time', q.endTime);
  if (q.futureHours !== undefined) params.set('future_hours', String(q.futureHours));
  return request<VerificationResponse>(`/verification/${favoriteId}?${params.toString()}`);
}

export function triggerManualSync(): Promise<unknown> {
  return request('/sync', { method: 'POST' });
}
