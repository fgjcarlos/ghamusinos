// useHRZones: minutes per heart-rate zone for a window (DA-003).
// Fases 1.4 (issue #16, DW-002). The hook owns the request and the
// loading/error state; the container decides how to render it.

import { useEffect, useState } from 'react';
import { fetchHRZones, type HRZonesResponse } from '../../../lib/api/dashboard';
import { shareRequest } from './shareRequest';
import { describeError, initialAsyncState, type AsyncState } from './types';

export function useHRZones(from: string, to: string): AsyncState<HRZonesResponse> {
  const [state, setState] = useState<AsyncState<HRZonesResponse>>(initialAsyncState);

  useEffect(() => {
    let cancelled = false;
    setState((prev) => ({ ...prev, loading: true, error: null }));
    shareRequest(`hr-zones:${from}:${to}`, () => fetchHRZones(from, to))
      .then((data) => {
        if (cancelled) return;
        setState({ data, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setState({ data: null, loading: false, error: describeError(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [from, to]);

  return state;
}
