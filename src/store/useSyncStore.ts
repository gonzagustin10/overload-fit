import { create } from 'zustand';

import { countRows, getSyncService, type SyncResult } from '../services/syncService';
import { useAuthStore } from './useAuthStore';
import { useHistoryStore } from './useHistoryStore';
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
      const result = await service.syncNow(user.id);
      set({ status: 'idle', lastSyncedAt: Date.now(), lastResult: result });

      // Si llegaron datos de otro dispositivo, se refrescan las pantallas que los muestran.
      if (countRows(result.pulled) > 0) {
        void useRoutineStore.getState().loadAllSplits();
        void useHistoryStore.getState().refresh();
      }
    } catch (error) {
      set({ status: 'error', error: toErrorMessage(error) });
    }
  },
}));
