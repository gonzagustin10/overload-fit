import { useCallback, useEffect, useState } from 'react';

import { getDatabase } from '../db/database';
import { toErrorMessage } from '../store/storeUtils';
import { useAuthStore } from '../store/useAuthStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { generateId } from '../utils/uuid';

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
        const auth = useAuthStore.getState();
        if (!auth.currentUserId) {
          // TODO(sync): al iniciar sesión con Supabase, reasignar los datos de este perfil local.
          auth.setUser({ id: generateId(), email: null, displayName: null });
        }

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

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}
