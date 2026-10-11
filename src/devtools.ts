import { getDatabase } from './db/database';
import { useAuthStore } from './store/useAuthStore';
import { useExerciseStore } from './store/useExerciseStore';
import { useHistoryStore } from './store/useHistoryStore';
import { useRoutineStore } from './store/useRoutineStore';
import { useSyncStore } from './store/useSyncStore';
import { useWorkoutStore } from './store/useWorkoutStore';

/**
 * Solo en desarrollo: deja los stores y la DB accesibles desde la Console de
 * React Native DevTools (tecla `j` en la terminal de Expo). Ejemplos:
 *
 *   __stores.workout.getState().activeWorkout
 *   __stores.sync.getState()
 *   await __stores.sync.getState().syncNow()
 *   await __sql("SELECT sync_status, count(*) n FROM set_logs GROUP BY 1")
 */
if (__DEV__) {
  Object.assign(globalThis, {
    __stores: {
      auth: useAuthStore,
      exercises: useExerciseStore,
      history: useHistoryStore,
      routines: useRoutineStore,
      sync: useSyncStore,
      workout: useWorkoutStore,
    },
    __sql: async (query: string) => (await getDatabase()).getAllAsync(query),
  });
}
