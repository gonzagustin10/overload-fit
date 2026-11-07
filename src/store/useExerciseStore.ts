import { create } from 'zustand';

import { getRepositories } from '../db/repositories';
import type { Equipment, Exercise, MuscleGroup, NewCustomExercise, UUID } from '../types/types';
import { useAuthStore, requireUserId } from './useAuthStore';
import { createRequestGuard, toErrorMessage } from './storeUtils';

interface ExerciseState {
  /** Lista visible (respeta el filtro de grupo muscular). */
  exercises: Exercise[];
  /** Todos los ejercicios conocidos por id, sin filtrar: para resolver nombres en otras pantallas. */
  catalog: Record<UUID, Exercise>;
  /** null → todos los grupos. */
  selectedMuscleGroup: MuscleGroup | null;
  /** Filtro de equipamiento (solo en memoria, se aplica sobre la lista visible). null → todos. */
  selectedEquipment: Equipment | null;
  isLoading: boolean;
  error: string | null;

  setEquipment: (equipment: Equipment | null) => void;
  /** Sin argumento recarga con el filtro actual; `null` quita el filtro. */
  loadExercises: (muscleGroup?: MuscleGroup | null) => Promise<void>;
  /** Carga el catálogo completo (sin tocar el filtro ni la lista visible). */
  loadCatalog: () => Promise<void>;
  /** Devuelve el ejercicio creado; si falla, deja `error` y relanza para que la UI reaccione. */
  createCustomExercise: (draft: NewCustomExercise) => Promise<Exercise>;
}

const loads = createRequestGuard();

/** Mismo orden que el repositorio: grupo muscular y nombre. */
const byGroupAndName = (a: Exercise, b: Exercise): number =>
  a.muscleGroup.localeCompare(b.muscleGroup) ||
  a.name.localeCompare(b.name, 'es', { sensitivity: 'base' });

const indexById = (catalog: Record<UUID, Exercise>, exercises: readonly Exercise[]) => ({
  ...catalog,
  ...Object.fromEntries(exercises.map((e) => [e.id, e])),
});

export const useExerciseStore = create<ExerciseState>()((set, get) => ({
  exercises: [],
  catalog: {},
  selectedMuscleGroup: null,
  selectedEquipment: null,
  isLoading: false,
  error: null,

  setEquipment: (equipment) => set({ selectedEquipment: equipment }),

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
      set((state) => ({ catalog: indexById(state.catalog, exercises) }));
      if (loads.isLatest(request)) set({ exercises, isLoading: false });
    } catch (error) {
      if (loads.isLatest(request)) set({ isLoading: false, error: toErrorMessage(error) });
    }
  },

  loadCatalog: async () => {
    try {
      const { exercises: repo } = await getRepositories();
      const all = await repo.getAll(useAuthStore.getState().currentUserId);
      set((state) => ({ catalog: indexById(state.catalog, all) }));
    } catch (error) {
      set({ error: toErrorMessage(error) });
    }
  },

  createCustomExercise: async (draft) => {
    set({ error: null });
    try {
      const { exercises: repo } = await getRepositories();
      const created = await repo.createCustom(draft, requireUserId());

      set((state) => ({ catalog: indexById(state.catalog, [created]) }));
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
