import { useCallback, useEffect, useState } from 'react';

import { getDatabase } from '../db/database';
import { syncStreakReminder } from '../services/streakNotifications';
import { startSyncTriggers } from '../services/syncTriggers';
import { cancelInactivityReminders, syncWorkoutReminders } from '../services/workoutNotifications';
import { toErrorMessage } from '../store/storeUtils';
import { useAuthStore } from '../store/useAuthStore';
import { useExerciseNotesStore } from '../store/useExerciseNotesStore';
import { useHistoryStore } from '../store/useHistoryStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { toLocalDate } from '../utils/dates';
import { createLogger } from '../utils/logger';
import { computeStreak } from '../utils/streak';

const log = createLogger('app');

export type BootstrapState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'error'; message: string };

/**
 * Prepara la app antes de mostrar la UI:
 * 1. Espera a que se restaure la sesión desde AsyncStorage.
 * 2. Si no hay usuario, crea un perfil local (la app funciona 100% offline).
 * 3. Abre la DB, aplica migraciones y carga el catálogo base.
 * 4. Carga el perfil del usuario.
 * 5. Retoma una sesión de entrenamiento que haya quedado abierta.
 * Ya con la UI visible: adopta la sesión de Supabase (si hay) y arranca la sincronización.
 */
export function useAppBootstrap(): BootstrapState & { retry: () => void } {
  const authHydrated = useAuthStore((s) => s.hasHydrated);
  const settingsHydrated = useSettingsStore((s) => s.hasHydrated);
  const hasHydrated = authHydrated && settingsHydrated;
  const [state, setState] = useState<BootstrapState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!hasHydrated) return;
    let cancelled = false;

    (async () => {
      try {
        const user = useAuthStore.getState().ensureLocalUser();
        log.info(`Usuario: ${user.isLocal ? `perfil local ${user.id}` : (user.email ?? user.id)}`);
        await getDatabase();
        // Antes de mostrar la UI: el perfil decide si va el onboarding y en qué unidad se ven los pesos.
        await useProfileStore.getState().load();
        void useExerciseNotesStore.getState().load();
        await useWorkoutStore.getState().resumeWorkoutIfActive();
        if (!cancelled) setState({ status: 'ready' });
      } catch (error) {
        log.error('Falló el arranque:', error);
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
    const stopSync = startSyncTriggers();
    // Al iniciar o cerrar sesión cambia el usuario: su perfil es otro.
    const stopProfile = useAuthStore.subscribe((state, previous) => {
      if (state.currentUserId === previous.currentUserId) return;
      void useProfileStore.getState().load();
      void useExerciseNotesStore.getState().load();
    });
    // Aviso de racha en riesgo: se reprograma cuando cambian los días entrenados o el ajuste.
    const syncReminder = () =>
      void syncStreakReminder(
        computeStreak(useHistoryStore.getState().trainingDays, toLocalDate()),
        useSettingsStore.getState().streakReminders,
      );
    const stopStreakFromHistory = useHistoryStore.subscribe((state, previous) => {
      if (state.trainingDays !== previous.trainingDays) syncReminder();
    });
    const syncWeekly = () => {
      const { reminderDays, reminderMinutes } = useSettingsStore.getState();
      void syncWorkoutReminders(reminderDays, reminderMinutes);
    };
    const stopStreakFromSettings = useSettingsStore.subscribe((state, previous) => {
      if (state.streakReminders !== previous.streakReminders) syncReminder();
      if (state.reminderDays !== previous.reminderDays || state.reminderMinutes !== previous.reminderMinutes) {
        syncWeekly();
      }
      if (!state.inactivityReminders && previous.inactivityReminders) void cancelInactivityReminders();
    });
    // Al abrir: por si el permiso cambió o la app se reinstaló.
    syncWeekly();
    void useHistoryStore.getState().refresh();
    return () => {
      stopSync();
      stopProfile();
      stopStreakFromHistory();
      stopStreakFromSettings();
    };
  }, [isReady]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { ...state, retry };
}
