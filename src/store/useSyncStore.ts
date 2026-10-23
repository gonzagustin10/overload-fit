import { create } from 'zustand';

import { getAuthService } from '../services/authService';
import { countRows, getSyncService, type SyncResult } from '../services/syncService';
import { useAuthStore } from './useAuthStore';
import { useExerciseNotesStore } from './useExerciseNotesStore';
import { useHistoryStore } from './useHistoryStore';
import { useProfileStore } from './useProfileStore';
import { useRoutineStore } from './useRoutineStore';
import { createLogger } from '../utils/logger';
import { toErrorMessage } from './storeUtils';

const log = createLogger('sync');

export type SyncStatus =
  /** Sin Supabase configurado o con perfil local: no hay nada que sincronizar. */
  | 'disabled'
  | 'idle'
  | 'syncing'
  | 'error';

interface SyncState {
  status: SyncStatus;
  lastSyncedAt: number | null;
  lastResult: SyncResult | null;
  error: string | null;

  /** Sincroniza ahora (no hace nada si está deshabilitado). Nunca lanza: el error queda en el estado. */
  syncNow: () => Promise<void>;
}

export const useSyncStore = create<SyncState>()((set) => ({
  status: 'idle',
  lastSyncedAt: null,
  lastResult: null,
  error: null,

  syncNow: async () => {
    const service = getSyncService();
    const user = useAuthStore.getState().user;
    if (!service || !user || user.isLocal) {
      log.debug(!service ? 'Sync deshabilitado: Supabase no configurado' : 'Sync deshabilitado: perfil local sin cuenta');
      set({ status: 'disabled', error: null });
      return;
    }

    set({ status: 'syncing', error: null });
    try {
      // Sin sesión en Supabase, las subidas irían como anónimo y las rechaza RLS:
      // se avisa que hay que volver a entrar en vez de mostrar ese error.
      const sessionState = await getAuthService()?.getSessionState().catch(() => 'unknown' as const);
      if (sessionState === 'missing' && useAuthStore.getState().handleSessionExpired()) {
        set({ status: 'disabled', error: null });
        return;
      }

      const result = await service.syncNow(user.id);
      set({ status: 'idle', lastSyncedAt: Date.now(), lastResult: result });

      // Si llegaron datos de otro dispositivo, se refrescan las pantallas que los muestran.
      if (countRows(result.pulled) > 0) {
        void useRoutineStore.getState().loadAllSplits();
        void useHistoryStore.getState().refresh();
        void useProfileStore.getState().load();
        void useExerciseNotesStore.getState().load();
      }
    } catch (error) {
      set({ status: 'error', error: toErrorMessage(error) });
    }
  },
}));
