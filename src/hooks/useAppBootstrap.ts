import { useCallback, useEffect, useState } from 'react';

import { getDatabase } from '../db/database';
import { startSyncTriggers } from '../services/syncTriggers';
import { toErrorMessage } from '../store/storeUtils';
import { useAuthStore } from '../store/useAuthStore';
import { useWorkoutStore } from '../store/useWorkoutStore';

export type BootstrapState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'error'; message: string };

/**
 * Prepara la app antes de mostrar la UI:
 * 1. Espera a que se restaure la sesión desde AsyncStorage.
 * 2. Si no hay usuario, crea un perfil local (la app funciona 100% offline).
 * 3. Abre la DB, aplica migraciones y carga el catálogo base.
 * 4. Retoma una sesión de entrenamiento que haya quedado abierta.
 * Ya con la UI visible: adopta la sesión de Supabase (si hay) y arranca la sincronización.
 */
export function useAppBootstrap(): BootstrapState & { retry: () => void } {
  const hasHydrated = useAuthStore((s) => s.hasHydrated);
  const [state, setState] = useState<BootstrapState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!hasHydrated) return;
    let cancelled = false;

    (async () => {
      try {
        useAuthStore.getState().ensureLocalUser();
        await getDatabase();
        await useWorkoutStore.getState().resumeWorkoutIfActive();
        if (!cancelled) setState({ status: 'ready' });
      } catch (error) {
        if (!cancelled) setState({ status: 'error', message: toErrorMessage(error) });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [hasHydrated, attempt]);

  const isReady = state.status === 'ready';
  useEffect(() => {
    if (!isReady) return;
    // No bloquea el arranque: sin conexión, refrescar el token podría demorar.
    void useAuthStore.getState().restoreRemoteSession();
    return startSyncTriggers();
  }, [isReady]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}
