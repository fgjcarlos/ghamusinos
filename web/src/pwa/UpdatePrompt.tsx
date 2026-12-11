// "New version" notice of the installed app (issue #368). The service worker
// is registered in prompt mode: a new deploy waits until the user accepts,
// so nobody loses what they are typing to a surprise reload.

import { useRegisterSW } from 'virtual:pwa-register/react';
import styles from './Pwa.module.css';

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;
  return (
    <div className={styles.update} role="status">
      <span>Hay una versión nueva de Ghamusinos.</span>
      <button
        type="button"
        className={styles.primary}
        onClick={() => void updateServiceWorker(true)}
      >
        Actualizar
      </button>
      <button type="button" className={styles.secondary} onClick={() => setNeedRefresh(false)}>
        Más tarde
      </button>
    </div>
  );
}
