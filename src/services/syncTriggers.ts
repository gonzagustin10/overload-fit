import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { AppState } from 'react-native';

import { useAuthStore } from '../store/useAuthStore';
import { useSyncStore } from '../store/useSyncStore';

/** Evita sincronizar en ráfaga (ej. la app entra y sale de primer plano varias veces). */
const MIN_INTERVAL_MS = 30_000;

const isOnline = (state: NetInfoState): boolean =>
  state.isConnected === true && state.isInternetReachable !== false;

/**
 * Dispara la sincronización:
 * - al iniciar (abrir la app),
 * - al recuperar conexión,
 * - al volver la app a primer plano,
 * - al cambiar de usuario (ej. justo después de iniciar sesión).
 * @returns función para desuscribirse.
 */
export function startSyncTriggers(): () => void {
  let lastRun = 0;
  let online = true;

  const run = (force = false) => {
    const now = Date.now();
    if (!force && now - lastRun < MIN_INTERVAL_MS) return;
    lastRun = now;
    void useSyncStore.getState().syncNow();
  };

  const unsubscribeNet = NetInfo.addEventListener((state) => {
    const nowOnline = isOnline(state);
    if (nowOnline && !online) run(true);
    online = nowOnline;
  });

  const appStateSubscription = AppState.addEventListener('change', (state) => {
    if (state === 'active' && online) run();
  });

  const unsubscribeAuth = useAuthStore.subscribe((state, previous) => {
    if (state.currentUserId !== previous.currentUserId && state.user && !state.user.isLocal) run(true);
  });

  run(true);

  return () => {
    unsubscribeNet();
    appStateSubscription.remove();
    unsubscribeAuth();
  };
}
