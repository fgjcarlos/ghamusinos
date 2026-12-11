/**
 * Native fetch-based API client for GPX endpoints.
 * Las peticiones pasan por apiFetch (./http), que añade el token de sesión.
 */

import { apiFetch } from './http';
import { ApiError, CompareResponse, PaginatedTracks, StoredTrackDetail } from './types';

const BASE_URL = '/api/v1/gpx';

async function handleResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new ApiError(response.status, `HTTP ${response.status}: ${text}`);
  }
  return response.json() as Promise<T>;
}

/**
 * listGpxTracks devuelve los tracks del usuario autenticado.
 * @param limit Page size (default 20, max 100 — validado por backend)
 * @param offset Offset for pagination (default 0)
 */
export async function listGpxTracks(
  limit: number = 20,
  offset: number = 0,
): Promise<PaginatedTracks> {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
  });
  const response = await apiFetch(`${BASE_URL}?${params}`, {
    method: 'GET',
  });
  return handleResponse<PaginatedTracks>(response);
}

/**
 * getGpxTrack devuelve el detalle (con climbs + risk_zones) de un track.
 * @param id Track UUID
 * @param signal AbortSignal opcional para cancelar la peticion en vuelo
 */
export async function getGpxTrack(id: string, signal?: AbortSignal): Promise<StoredTrackDetail> {
  // exactOptionalPropertyTypes: signal es AbortSignal|undefined, no
  // AbortSignal|undefined assignable a RequestInit["signal"]. Construimos
  // el init sin la prop si no se pasa (mismo patron que uploadGpx).
  const init: RequestInit = {
    method: 'GET',
  };
  if (signal) {
    init.signal = signal;
  }
  const response = await apiFetch(`${BASE_URL}/${encodeURIComponent(id)}`, init);
  return handleResponse<StoredTrackDetail>(response);
}

/**
 * deleteGpxTrack elimina un track + cascadea climbs + risk_zones.
 * @param id Track UUID
 */
export async function deleteGpxTrack(id: string): Promise<void> {
  const response = await apiFetch(`${BASE_URL}/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new ApiError(response.status, `HTTP ${response.status}: ${text}`);
  }
  // 204 No Content — no hay body que parsear.
}

/**
 * compareGpxTracks devuelve 1-3 tracks con un diff calculado.
 * @param ids Array de UUIDs (1..3, validado por backend)
 */
export async function compareGpxTracks(ids: string[]): Promise<CompareResponse> {
  const response = await apiFetch(`${BASE_URL}/compare`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ ids }),
  });
  return handleResponse<CompareResponse>(response);
}

/**
 * uploadGpx sube un archivo .gpx al backend.
 * @param file GPX file selected by user
 * @param signal AbortSignal para cancelar (opcional)
 * @returns Objeto con id del track creado
 */
export async function uploadGpx(file: File, signal?: AbortSignal): Promise<{ id: string }> {
  const form = new FormData();
  form.append('file', file);
  // exactOptionalPropertyTypes: signal es AbortSignal|null en
  // RequestInit, no AbortSignal|undefined. Construimos el init
  // sin la prop si signal es undefined.
  const init: RequestInit = {
    method: 'POST',
    body: form,
  };
  if (signal !== undefined) {
    init.signal = signal;
  }
  const response = await apiFetch(`${BASE_URL}/upload`, init);
  return handleResponse<{ id: string }>(response);
}
