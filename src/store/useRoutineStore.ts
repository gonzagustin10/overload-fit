import { create } from 'zustand';

import { getRepositories } from '../db/repositories';
import type {
  RoutineExerciseDraft,
  SplitTemplateKey,
  SplitWithDays,
  UUID,
} from '../types/types';
import { generateDayNames, SPLIT_TEMPLATES } from '../utils/splitTemplates';
import { generateId } from '../utils/uuid';
import { requireUserId } from './useAuthStore';
import { toErrorMessage } from './storeUtils';

/** Configuración editable de un ejercicio dentro de un día (Paso 2). */
export type RoutineExerciseConfig = Pick<
  RoutineExerciseDraft,
  'targetSets' | 'repRangeMin' | 'repRangeMax' | 'restSeconds' | 'weightIncrementKg' | 'notes'
>;

export const DEFAULT_EXERCISE_CONFIG: RoutineExerciseConfig = {
  targetSets: 3,
  repRangeMin: 8,
  repRangeMax: 12,
  restSeconds: 90,
  weightIncrementKg: null,
  notes: null,
};

/**
 * Borrador del asistente. Días y ejercicios llevan ID desde que se crean, así la UI
 * puede referenciarlos antes de guardar (el repositorio inserta los IDs que no existen).
 * Es compatible con `SplitDraft`, así que se pasa tal cual a `RoutineRepository.save`.
 */
export interface RoutineDraft {
  /** Presente solo al editar una rutina existente. */
  id?: UUID;
  name: string;
  template: SplitTemplateKey;
  isActive: boolean;
  days: RoutineDayDraft[];
}

export interface RoutineDayDraft {
  id: UUID;
  name: string;
  exercises: (RoutineExerciseDraft & { id: UUID })[];
}

interface RoutineState {
  activeSplit: SplitWithDays | null;
  allSplits: SplitWithDays[];
  routineDraft: RoutineDraft | null;
  isLoading: boolean;
  error: string | null;

  loadAllSplits: () => Promise<void>;
  loadActiveSplit: () => Promise<void>;
  setActiveSplit: (splitId: UUID) => Promise<void>;

  /** Paso 1: genera los días según la plantilla. Para 'custom' hacen falta los nombres. */
  startRoutineDraft: (template: SplitTemplateKey, customDayNames?: readonly string[]) => void;
  /** Abre una rutina guardada en el asistente para editarla. */
  editSplit: (splitId: UUID) => void;
  updateDraftDetails: (fields: Partial<Pick<RoutineDraft, 'name' | 'isActive'>>) => void;
  renameDraftDay: (dayId: UUID, name: string) => void;

  /** Paso 2. Un ejercicio no puede repetirse dentro del mismo día. */
  addExerciseToDraft: (
    dayId: UUID,
    exerciseId: UUID,
    config?: Partial<RoutineExerciseConfig>,
  ) => void;
  updateExerciseInDraft: (
    dayId: UUID,
    exerciseId: UUID,
    config: Partial<RoutineExerciseConfig>,
  ) => void;
  removeExerciseFromDraft: (dayId: UUID, exerciseId: UUID) => void;

  /** Persiste el borrador en una transacción, refresca las rutinas y limpia el borrador. */
  saveCurrentDraft: () => Promise<SplitWithDays>;
  discardDraft: () => void;
}

const pickActive = (splits: SplitWithDays[]): SplitWithDays | null =>
  splits.find((s) => s.isActive) ?? null;

export const useRoutineStore = create<RoutineState>()((set, get) => {
  /** Aplica una transformación inmutable al borrador (falla si no hay uno abierto). */
  const updateDraft = (recipe: (draft: RoutineDraft) => RoutineDraft): void => {
    const draft = get().routineDraft;
    if (!draft) throw new Error('No hay una rutina en edición.');
    set({ routineDraft: recipe(draft) });
  };

  const updateDay = (dayId: UUID, recipe: (day: RoutineDayDraft) => RoutineDayDraft): void =>
    updateDraft((draft) => {
      if (!draft.days.some((d) => d.id === dayId)) throw new Error(`El día ${dayId} no existe.`);
      return { ...draft, days: draft.days.map((d) => (d.id === dayId ? recipe(d) : d)) };
    });

  const refresh = async (): Promise<SplitWithDays[]> => {
    const { routines } = await getRepositories();
    const allSplits = await routines.getAll(requireUserId());
    set({ allSplits, activeSplit: pickActive(allSplits) });
    return allSplits;
  };

  /** Envuelve una acción async con isLoading / error. */
  const withLoading = async <T>(task: () => Promise<T>): Promise<T> => {
    set({ isLoading: true, error: null });
    try {
      return await task();
    } catch (error) {
      set({ error: toErrorMessage(error) });
      throw error;
    } finally {
      set({ isLoading: false });
    }
  };

  return {
    activeSplit: null,
    allSplits: [],
    routineDraft: null,
    isLoading: false,
    error: null,

    loadAllSplits: () => withLoading(refresh).then(() => undefined).catch(() => undefined),

    // Hoy no hay una consulta más barata que getAll (pocas rutinas por usuario);
    // se mantiene separada para que la UI exprese su intención.
    loadActiveSplit: () => get().loadAllSplits(),

    setActiveSplit: (splitId) =>
      withLoading(async () => {
        const { routines } = await getRepositories();
        const updated = await routines.setActive(splitId, requireUserId());
        if (!updated) throw new Error('La rutina no existe.');
        await refresh();
      }),

    startRoutineDraft: (template, customDayNames = []) => {
      const dayNames = generateDayNames(template, customDayNames);
      set({
        error: null,
        routineDraft: {
          name: SPLIT_TEMPLATES[template].name,
          template,
          // La primera rutina del usuario queda activa por defecto.
          isActive: get().allSplits.length === 0,
          days: dayNames.map((name) => ({ id: generateId(), name, exercises: [] })),
        },
      });
    },

    editSplit: (splitId) => {
      const split = get().allSplits.find((s) => s.id === splitId);
      if (!split) throw new Error('La rutina no existe.');
      set({
        error: null,
        routineDraft: {
          id: split.id,
          name: split.name,
          template: split.template,
          isActive: split.isActive,
          days: split.days.map((day) => ({
            id: day.id,
            name: day.name,
            exercises: day.exercises.map((e) => ({
              id: e.id,
              exerciseId: e.exerciseId,
              targetSets: e.targetSets,
              repRangeMin: e.repRangeMin,
              repRangeMax: e.repRangeMax,
              restSeconds: e.restSeconds,
              weightIncrementKg: e.weightIncrementKg,
              notes: e.notes,
            })),
          })),
        },
      });
    },

    updateDraftDetails: (fields) => updateDraft((draft) => ({ ...draft, ...fields })),

    renameDraftDay: (dayId, name) => updateDay(dayId, (day) => ({ ...day, name })),

    addExerciseToDraft: (dayId, exerciseId, config = {}) =>
      updateDay(dayId, (day) => {
        if (day.exercises.some((e) => e.exerciseId === exerciseId)) {
          throw new Error(`El ejercicio ya está en "${day.name}".`);
        }
        return {
          ...day,
          exercises: [
            ...day.exercises,
            { ...DEFAULT_EXERCISE_CONFIG, ...config, id: generateId(), exerciseId },
          ],
        };
      }),

    updateExerciseInDraft: (dayId, exerciseId, config) =>
      updateDay(dayId, (day) => ({
        ...day,
        exercises: day.exercises.map((e) => (e.exerciseId === exerciseId ? { ...e, ...config } : e)),
      })),

    removeExerciseFromDraft: (dayId, exerciseId) =>
      updateDay(dayId, (day) => ({
        ...day,
        exercises: day.exercises.filter((e) => e.exerciseId !== exerciseId),
      })),

    saveCurrentDraft: () =>
      withLoading(async () => {
        const draft = get().routineDraft;
        if (!draft) throw new Error('No hay una rutina en edición.');

        const { routines } = await getRepositories();
        const saved = await routines.save(draft, requireUserId());
        await refresh();
        set({ routineDraft: null });
        return saved;
      }),

    discardDraft: () => set({ routineDraft: null, error: null }),
  };
});
