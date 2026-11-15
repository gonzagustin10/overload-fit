import { create } from 'zustand';

import { getRepositories } from '../db/repositories';
import type { UUID } from '../types/types';
import { filterByGrip } from '../utils/grip';
import { computePersonalRecords, findNewRecords, type RecordKind, type RecordSet } from '../utils/personalRecords';
import { estimateOneRepMax } from '../utils/workoutMetrics';
import { createLogger } from '../utils/logger';
import { requireUserId } from './useAuthStore';
import { useWorkoutStore } from './useWorkoutStore';

const log = createLogger('workout');

export interface RecordCelebration {
  /** Cambia en cada récord: la UI lo usa para reiniciar la animación y el auto-cierre. */
  id: number;
  exerciseName: string;
  kinds: RecordKind[];
  weightKg: number;
  reps: number;
  oneRepMaxKg: number | null;
}

interface RecordsState {
  /** Series efectivas del historial por ejercicio (sin la sesión en curso). */
  historySets: Record<UUID, RecordSet[]>;
  celebration: RecordCelebration | null;

  /** Carga el historial de los ejercicios de la sesión que todavía no estén cargados. */
  loadForActiveWorkout: () => Promise<void>;
  /** Tras completar una serie: si supera un récord, deja la celebración para mostrar. */
  checkCompletedSet: (setId: UUID) => void;
  dismissCelebration: () => void;
  /** Al terminar o descartar la sesión. */
  reset: () => void;
}

let celebrationId = 0;

export const useRecordsStore = create<RecordsState>()((set, get) => ({
  historySets: {},
  celebration: null,

  loadForActiveWorkout: async () => {
    const workout = useWorkoutStore.getState().activeWorkout;
    if (!workout) return;
    const missing = workout.exercises.map((e) => e.exercise.id).filter((id) => !(id in get().historySets));
    if (missing.length === 0) return;

    try {
      const { workouts } = await getRepositories();
      const userId = requireUserId();
      const loaded = await Promise.all(
        missing.map(async (id) => [id, await workouts.getRecordSets(id, userId, workout.id)] as const),
      );
      set((state) => ({ historySets: { ...state.historySets, ...Object.fromEntries(loaded) } }));
    } catch (error) {
      // Sin historial no hay celebración, pero la sesión sigue funcionando.
      log.warn('No se pudo cargar el historial para récords:', error);
    }
  },

  checkCompletedSet: (setId) => {
    const workout = useWorkoutStore.getState().activeWorkout;
    const exercise = workout?.exercises.find((e) => e.sets.some((s) => s.id === setId));
    const completed = exercise?.sets.find((s) => s.id === setId);
    const history = exercise ? get().historySets[exercise.exercise.id] : undefined;
    if (!workout || !exercise || !completed || !history || !completed.isCompleted || completed.isWarmup) return;

    // Referencia: historial + las otras series ya completadas de esta sesión, solo con el mismo
    // agarre: un récord con agarre supino no se compara con las series de agarre prono.
    const sessionSets: RecordSet[] = filterByGrip(
      exercise.sets.filter((s) => s.id !== setId),
      completed,
    ).map((s) => ({ ...s, workoutLogId: workout.id, startedAt: workout.startedAt }));
    const sameGripHistory = filterByGrip(history, completed);
    if (sameGripHistory.length === 0) return;
    const kinds = findNewRecords(computePersonalRecords([...sameGripHistory, ...sessionSets]), completed);
    if (kinds.length === 0) return;

    set({
      celebration: {
        id: ++celebrationId,
        exerciseName: exercise.exercise.name,
        kinds,
        weightKg: completed.weightKg,
        reps: completed.reps,
        oneRepMaxKg: estimateOneRepMax(completed.weightKg, completed.reps),
      },
    });
  },

  dismissCelebration: () => set({ celebration: null }),

  reset: () => set({ historySets: {}, celebration: null }),
}));
