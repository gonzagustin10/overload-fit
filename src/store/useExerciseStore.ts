import { create } from 'zustand';

import { getRepositories } from '../db/repositories';
import type { Exercise, MuscleGroup, NewCustomExercise } from '../types/types';
import { useAuthStore, requireUserId } from './useAuthStore';
import { createRequestGuard, toErrorMessage } from './storeUtils';

interface ExerciseState {
  exercises: Exercise[];
  /** null → todos los grupos. */
  selectedMuscleGroup: MuscleGroup | null;
  isLoading: boolean;
  error: string | null;

  /** Sin argumento recarga con el filtro actual; `null` quita el filtro. */
  loadExercises: (muscleGroup?: MuscleGroup | null) => Promise<void>;
  /** Devuelve el ejercicio creado; si falla, deja `error` y relanza para que la UI reaccione. */
  createCustomExercise: (draft: NewCustomExercise) => Promise<Exercise>;
}

const loads = createRequestGuard();

/** Mismo orden que el repositorio: grupo muscular y nombre. */
const byGroupAndName = (a: Exercise, b: Exercise): number =>
  a.muscleGroup.localeCompare(b.muscleGroup) ||
  a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });

export const useExerciseStore = create<ExerciseState>()((set, get) => ({
  exercises: [],
  selectedMuscleGroup: null,
  isLoading: false,
  error: null,

  loadExercises: async (muscleGroup) => {
    const group = muscleGroup === undefined ? get().selectedMuscleGroup : muscleGroup;
    const request = loads.next();
    set({ selectedMuscleGroup: group, isLoading: true, error: null });

    try {
      // El catálogo base es visible aun sin sesión.
      const userId = useAuthStore.getState().currentUserId;
      const { exercises: repo } = await getRepositories();
      const exercises = group
        ? await repo.getByMuscleGroup(group, userId)
        : await repo.getAll(userId);
      if (loads.isLatest(request)) set({ exercises, isLoading: false });
    } catch (error) {
      if (loads.isLatest(request)) set({ isLoading: false, error: toErrorMessage(error) });
    }
  },

  createCustomExercise: async (draft) => {
    set({ error: null });
    try {
      const { exercises: repo } = await getRepositories();
      const created = await repo.createCustom(draft, requireUserId());

      const { selectedMuscleGroup } = get();
      if (selectedMuscleGroup === null || selectedMuscleGroup === created.muscleGroup) {
        set((state) => ({ exercises: [...state.exercises, created].sort(byGroupAndName) }));
      }
      return created;
    } catch (error) {
      set({ error: toErrorMessage(error) });
      throw error;
    }
  },
}));
