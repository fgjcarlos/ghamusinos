// Vitest stand-in for vite-plugin-pwa's virtual module (it only exists in
// a Vite build with the plugin). Tests mock it per case with vi.mock.

import { useState } from 'react';

export function useRegisterSW() {
  const needRefresh = useState(false);
  const offlineReady = useState(false);
  return {
    needRefresh,
    offlineReady,
    updateServiceWorker: (_reload?: boolean) => Promise.resolve(),
  };
}
