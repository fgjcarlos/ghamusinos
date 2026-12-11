// Offline notice inside the app shell (issue #368). The service worker
// keeps the shell available, but API data is never cached, so the user is
// told why pages cannot load instead of seeing generic errors.

import { useOnlineStatus } from './useOnlineStatus';
import styles from './Pwa.module.css';

export function OfflineBanner() {
  if (useOnlineStatus()) return null;
  return (
    <div className={styles.offline} role="status">
      Sin conexión. Tus datos se cargarán cuando vuelvas a tener red.
    </div>
  );
}
