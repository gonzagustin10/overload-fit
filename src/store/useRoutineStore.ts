import { create } from 'zustand';

import { getRepositories } from '../db/repositories';
import type {
  RoutineExerciseDraft,
  SplitTemplateKey,
  SplitWithDays,
  UUID,
} from '../types/types';
import { generateDayNames, SPLIT_TEMPLATES } from '../utils/splitTemplates';
import { getPlanTemplate } from '../data/planTemplates';
import { buildPlan, type PlanAdaptation } from '../utils/planBuilder';
import { normalizeSupersetGroups, toggleLinkWithNext } from '../utils/supersets';
import { generateId } from '../utils/uuid';
import { requireUserId } from './useAuthStore';
import { useProfileStore } from './useProfileStore';
import { createRequestGuard, toErrorMessage } from './storeUtils';

/** Configuración editable de un ejercicio dentro de un día (Paso 2). */
export type RoutineExerciseConfig = Pick<
  RoutineExerciseDraft,
  'targetSets' | 'repRangeMin' | 'repRangeMax' | 'restSeconds' | 'weightIncrementKg' | 'notes' | 'grip' | 'gripWidth'
>;

export const DEFAULT_EXERCISE_CONFIG: RoutineExerciseConfig = {
  targetSets: 3,
  repRangeMin: 8,
  repRangeMax: 12,
  restSeconds: 90,
  weightIncrementKg: null,
  notes: null,
  grip: null,
  gripWidth: null,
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
  /** Foto del borrador al abrirlo; sirve para saber si hay cambios sin guardar. */
  draftBaseline: string | null;
  isLoading: boolean;
  error: string | null;

  loadAllSplits: () => Promise<void>;
  loadActiveSplit: () => Promise<void>;
  setActiveSplit: (splitId: UUID) => Promise<void>;
  /**
   * Borra la rutina (borrado lógico, se sincroniza). El historial de entrenamientos se conserva.
   * Si era la activa, la app queda sin rutina activa hasta que el usuario elija otra.
   */
  deleteSplit: (splitId: UUID) => Promise<void>;

  /** Paso 1: genera los días según la plantilla. Para 'custom' hacen falta los nombres. */
  startRoutineDraft: (template: SplitTemplateKey, customDayNames?: readonly string[]) => void;
  /**
   * Paso 1 alternativo: arma el borrador desde un plan predefinido, adaptado al equipamiento y las
   * lesiones del perfil. Devuelve qué ejercicios se reemplazaron o se quitaron.
   */
  startRoutineDraftFromPlan: (planId: string) => Promise<PlanAdaptation[]>;
  /** Abre una rutina guardada en el asistente para editarla. */
  editSplit: (splitId: UUID) => void;
  /** Toma el borrador actual como punto de partida (nada sin guardar). */
  markDraftPristine: () => void;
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
  /** Mueve el ejercicio una posición arriba (-1) o abajo (+1). En los extremos no hace nada. */
  moveExerciseInDraft: (dayId: UUID, exerciseId: UUID, direction: -1 | 1) => void;
  /** Une el ejercicio `index` con el siguiente en una superserie, o los separa. */
  toggleSupersetInDraft: (dayId: UUID, index: number) => void;

  /**
   * Agrega o quita días. Cambiar la cantidad de días convierte la rutina en 'custom',
   * porque deja de corresponder a la plantilla original.
   * @returns el id del día creado.
   */
  addDayToDraft: (name?: string) => UUID;
  removeDayFromDraft: (dayId: UUID) => void;
  /** Mueve el día a la posición `toIndex` (se acota a los extremos). */
  moveDayInDraft: (dayId: UUID, toIndex: number) => void;

  /** Persiste el borrador en una transacción, refresca las rutinas y limpia el borrador. */
  saveCurrentDraft: () => Promise<SplitWithDays>;
  discardDraft: () => void;
}

/** Serialización estable del borrador, para compararlo contra su estado inicial. */
export const snapshotDraft = (draft: RoutineDraft): string => JSON.stringify(draft);

/** true si el borrador cambió respecto de `baseline` (null = todavía no hay punto de partida). */
export const isDraftDirty = (draft: RoutineDraft | null, baseline: string | null): boolean =>
  draft !== null && baseline !== null && snapshotDraft(draft) !== baseline;

const pickActive = (splits: SplitWithDays[]): SplitWithDays | null =>
  splits.find((s) => s.isActive) ?? null;

export const MAX_DRAFT_DAYS = 7;

/**
 * Primer problema que impide guardar el borrador, o null si está listo.
 * La UI lo usa para explicar por qué no se puede guardar; `saveCurrentDraft` lo aplica.
 */
export function getDraftValidationError(draft: RoutineDraft): string | null {
  if (draft.name.trim().length === 0) return 'Ponele un nombre a la rutina.';
  if (draft.days.length === 0) return 'La rutina necesita al menos un día.';
  if (draft.days.length > MAX_DRAFT_DAYS) return `La rutina puede tener hasta ${MAX_DRAFT_DAYS} días.`;
  if (draft.days.some((d) => d.name.trim().length === 0)) return 'Todos los días necesitan un nombre.';
  if (!draft.days.some((d) => d.exercises.length > 0)) {
    return 'Agregá al menos un ejercicio a algún día.';
  }
  const invalid = draft.days.find((d) => d.exercises.some((e) => e.repRangeMin > e.repRangeMax));
  if (invalid) return `Revisá los rangos de repeticiones de "${invalid.name}".`;
  return null;
}

const loads = createRequestGuard();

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
    // Varias pantallas y el sync recargan a la vez. Una lectura que empezó antes de guardar
    // (con los datos viejos) puede terminar después: solo se aplica la última que empezó.
    const request = loads.next();
    const { routines } = await getRepositories();
    const allSplits = await routines.getAll(requireUserId());
    if (loads.isLatest(request)) set({ allSplits, activeSplit: pickActive(allSplits) });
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
    draftBaseline: null,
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

    deleteSplit: (splitId) =>
      withLoading(async () => {
        const { routines } = await getRepositories();
        const deleted = await routines.softDelete(splitId, requireUserId());
        if (!deleted) throw new Error('La rutina no existe.');
        // Si se estaba editando, el borrador ya no tiene sentido.
        if (get().routineDraft?.id === splitId) set({ routineDraft: null, draftBaseline: null });
        await refresh();
      }),

    startRoutineDraft: (template, customDayNames = []) => {
      const dayNames = generateDayNames(template, customDayNames);
      const routineDraft: RoutineDraft = {
        name: SPLIT_TEMPLATES[template].name,
        template,
        // La primera rutina del usuario queda activa por defecto.
        isActive: get().allSplits.length === 0,
        days: dayNames.map((name) => ({ id: generateId(), name, exercises: [] })),
      };
      set({ error: null, routineDraft, draftBaseline: snapshotDraft(routineDraft) });
    },

    startRoutineDraftFromPlan: async (planId) => {
      const plan = getPlanTemplate(planId);
      if (!plan) throw new Error('El plan no existe.');
      const { exercises } = await getRepositories();
      const catalog = await exercises.getAll(requireUserId());
      const { trainingLocation, injuries } = useProfileStore.getState().profile;
      const built = buildPlan(plan, catalog, { trainingLocation, injuries });

      const routineDraft: RoutineDraft = {
        name: plan.name,
        template: plan.template,
        isActive: get().allSplits.length === 0,
        days: built.days.map((day) => ({
          id: generateId(),
          name: day.name,
          exercises: day.exercises.map((e) => ({
            id: generateId(),
            exerciseId: e.exerciseId,
            targetSets: e.targetSets,
            repRangeMin: e.repRangeMin,
            repRangeMax: e.repRangeMax,
            restSeconds: e.restSeconds,
            weightIncrementKg: null,
            notes: null,
            supersetGroup: e.supersetGroup,
          })),
        })),
      };
      set({ error: null, routineDraft, draftBaseline: snapshotDraft(routineDraft) });
      return built.adaptations;
    },

    editSplit: (splitId) => {
      const split = get().allSplits.find((s) => s.id === splitId);
      if (!split) throw new Error('La rutina no existe.');
      const routineDraft: RoutineDraft = {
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
            supersetGroup: e.supersetGroup,
            grip: e.grip,
            gripWidth: e.gripWidth,
          })),
        })),
      };
      set({ error: null, routineDraft, draftBaseline: snapshotDraft(routineDraft) });
    },

    markDraftPristine: () => {
      const draft = get().routineDraft;
      set({ draftBaseline: draft ? snapshotDraft(draft) : null });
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
            {
              ...DEFAULT_EXERCISE_CONFIG,
              restSeconds: useProfileStore.getState().profile.defaultRestSeconds,
              ...config,
              id: generateId(),
              exerciseId,
            },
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
        exercises: normalizeSupersetGroups(day.exercises.filter((e) => e.exerciseId !== exerciseId)),
      })),

    moveExerciseInDraft: (dayId, exerciseId, direction) =>
      updateDay(dayId, (day) => {
        const from = day.exercises.findIndex((e) => e.exerciseId === exerciseId);
        const to = from + direction;
        if (from === -1 || to < 0 || to >= day.exercises.length) return day;
        const exercises = [...day.exercises];
        const [moved] = exercises.splice(from, 1);
        if (moved) exercises.splice(to, 0, moved);
        // Sacar un ejercicio del medio de una superserie la separa (ver utils/supersets).
        return { ...day, exercises: normalizeSupersetGroups(exercises) };
      }),

    toggleSupersetInDraft: (dayId, index) =>
      updateDay(dayId, (day) => ({ ...day, exercises: toggleLinkWithNext(day.exercises, index) })),

    moveDayInDraft: (dayId, toIndex) =>
      updateDraft((draft) => {
        const from = draft.days.findIndex((d) => d.id === dayId);
        const to = Math.min(Math.max(toIndex, 0), draft.days.length - 1);
        if (from === -1 || to === from) return draft;
        const days = [...draft.days];
        const [moved] = days.splice(from, 1);
        if (moved) days.splice(to, 0, moved);
        return { ...draft, days };
      }),

    addDayToDraft: (name) => {
      const id = generateId();
      updateDraft((draft) => {
        if (draft.days.length >= MAX_DRAFT_DAYS) {
          throw new Error(`La rutina puede tener hasta ${MAX_DRAFT_DAYS} días.`);
        }
        const dayName = name?.trim() || `Día ${draft.days.length + 1}`;
        return {
          ...draft,
          template: 'custom',
          days: [...draft.days, { id, name: dayName, exercises: [] }],
        };
      });
      return id;
    },

    removeDayFromDraft: (dayId) =>
      updateDraft((draft) => {
        if (!draft.days.some((d) => d.id === dayId)) throw new Error(`El día ${dayId} no existe.`);
        if (draft.days.length <= 1) throw new Error('La rutina necesita al menos un día.');
        return { ...draft, template: 'custom', days: draft.days.filter((d) => d.id !== dayId) };
      }),

    saveCurrentDraft: () =>
      withLoading(async () => {
        const draft = get().routineDraft;
        if (!draft) throw new Error('No hay una rutina en edición.');
        const validationError = getDraftValidationError(draft);
        if (validationError) throw new Error(validationError);

        const { routines } = await getRepositories();
        const saved = await routines.save(draft, requireUserId());
        await refresh();
        set({ routineDraft: null, draftBaseline: null });
        return saved;
      }),

    discardDraft: () => set({ routineDraft: null, draftBaseline: null, error: null }),
  };
});
