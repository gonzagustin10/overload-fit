import { create } from 'zustand';

import { clampGrip, getGripOptions } from '../data/exerciseGrips';
import { availableEquipment } from '../data/trainingConstraints';
import { getRepositories, type Repositories } from '../db/repositories';
import type {
  Exercise,
  GripSelection,
  GripType,
  GripWidth,
  ISODateString,
  NewSetLogDraft,
  ProgressionSuggestion,
  RoutineExercise,
  SetType,
  SplitDayWithExercises,
  UUID,
  WorkoutWithSets,
} from '../types/types';
import { nowISO } from '../utils/dates';
import { getExerciseAlternatives } from '../utils/exerciseAlternatives';
import { describeGrip, hasGrip, NO_GRIP, sameGrip, toGripSelection } from '../utils/grip';
import { calculatePositionAwareProgression, getWeightIncrementKg } from '../utils/progressiveOverload';
import { applyStartingLoad, estimateStartingLoad } from '../utils/startingLoad';
import { shouldRestAfterSet } from '../utils/supersets';
import { defaultIncrementForUnit } from '../utils/units';
import { generateId } from '../utils/uuid';
import { buildWarmupSets, exercisesToWarmUp } from '../utils/warmup';
import { requireUserId } from './useAuthStore';
import { useProfileStore } from './useProfileStore';
import { useSettingsStore } from './useSettingsStore';
import { DEFAULT_EXERCISE_CONFIG } from './useRoutineStore';
import { getRestNotifier, prepareRestNotifications } from '../services/restNotifications';
import { cancelInactivityReminders, rescheduleInactivityReminders } from '../services/workoutNotifications';
import { createLogger } from '../utils/logger';
import { toErrorMessage } from './storeUtils';

const log = createLogger('workout');

// ---------------------------------------------------------------------------
// Tipos de la sesión activa (ViewModel)
// ---------------------------------------------------------------------------

export interface ActiveSet {
  id: UUID;
  setNumber: number;
  weightKg: number;
  reps: number;
  isCompleted: boolean;
  /** Siempre igual a setType === 'warmup' (lo mantiene `applySetUpdate`). */
  isWarmup: boolean;
  setType: SetType;
  rpe: number | null;
  completedAt: ISODateString | null;
  /** Agarre con el que se hizo (o se va a hacer) la serie. null = sin especificar. */
  grip: GripType | null;
  gripWidth: GripWidth | null;
}

export interface ActiveExercise {
  exercise: Exercise;
  /** null → ejercicio que ya no está en la rutina (o agregado fuera de ella). */
  routineExerciseId: UUID | null;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number;
  weightIncrementKg: number | null;
  /** Superserie de la rutina (ver utils/supersets). null → suelto. */
  supersetGroup: number | null;
  /** Agarre actual del ejercicio: lo usan las series nuevas y la sugerencia de peso. */
  grip: GripType | null;
  gripWidth: GripWidth | null;
  sets: ActiveSet[];
}

export interface ActiveWorkout {
  id: UUID;
  splitDayId: UUID | null;
  splitDayName: string;
  startedAt: ISODateString;
  notes: string | null;
  exercises: ActiveExercise[];
}

export type RestTimerStatus = 'idle' | 'running' | 'paused';

export interface RestTimer {
  status: RestTimerStatus;
  /** Ejercicio que disparó el descanso. */
  exerciseId: UUID | null;
  totalSeconds: number;
  remainingSeconds: number;
  /**
   * Epoch ms en que termina (solo con status 'running'). El tiempo restante se calcula
   * contra el reloj, así no se desfasa si la app pasa a segundo plano.
   */
  endsAt: number | null;
}

export interface ReplacementOption {
  exercise: Exercise;
  suggestion: ProgressionSuggestion;
}

/** Para cambiar el tipo de serie se usa `setType` (isWarmup se deriva). */
export type SetUpdate = Partial<Pick<ActiveSet, 'weightKg' | 'reps' | 'isCompleted' | 'setType' | 'rpe'>>;

interface WorkoutState {
  activeWorkout: ActiveWorkout | null;
  elapsedSeconds: number;
  restTimer: RestTimer;
  /**
   * Epoch ms de la última vez que un descanso llegó a 0 por sí solo (no al omitirlo).
   * La UI lo observa para vibrar o avisar.
   */
  restCompletedAt: number | null;
  /** Sugerencia de sobrecarga progresiva por exerciseId. */
  suggestions: Record<UUID, ProgressionSuggestion>;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;

  /** Con `warmup`, agrega series de aproximación al primer ejercicio de cada grupo muscular. */
  startWorkoutFromRoutineDay: (routineDayId: UUID, options?: { warmup?: boolean }) => Promise<void>;
  /** Actualiza la serie al instante y devuelve la promesa del autoguardado. */
  updateSet: (setLogId: UUID, fields: SetUpdate) => Promise<void>;
  /** Marca la serie completada e inicia el descanso configurado para su ejercicio. */
  completeSet: (setLogId: UUID) => Promise<void>;
  /** Agrega una serie al ejercicio copiando peso y reps de la última. */
  addSet: (exerciseId: UUID) => Promise<void>;
  /** Elimina una serie y renumera las siguientes. */
  removeSet: (setLogId: UUID) => Promise<void>;
  /**
   * Mueve un ejercicio dentro de la sesión en curso (p. ej. la máquina está ocupada y se
   * adelanta otro). Solo cambia esta sesión: la próxima vuelve al orden de la rutina.
   */
  moveExercise: (exerciseId: UUID, toIndex: number) => void;
  /**
   * Cambia el agarre de un ejercicio durante la sesión. Las series ya completadas conservan el suyo;
   * las pendientes pasan al nuevo. Si todavía no hizo ninguna serie, el peso y las reps sugeridos se
   * recalculan con el historial del nuevo agarre.
   */
  setExerciseGrip: (exerciseId: UUID, selection: GripSelection) => Promise<void>;
  /** Alternativas para reemplazar un ejercicio, con la sugerencia de peso de cada una. */
  getReplacementOptions: (exerciseId: UUID) => Promise<ReplacementOption[]>;
  /**
   * Reemplaza un ejercicio sin series completadas por otro, solo en esta sesión. El reemplazo
   * ocupa su lugar y su objetivo (series y rango); el peso sale de su propio historial.
   */
  replaceExercise: (exerciseId: UUID, replacement: Exercise) => Promise<void>;
  finishWorkout: () => Promise<WorkoutWithSets>;
  /** Descarta la sesión en curso (borrado lógico). */
  discardWorkout: () => Promise<void>;
  /** @returns true si había una sesión en curso y se recuperó. */
  resumeWorkoutIfActive: () => Promise<boolean>;

  pauseRestTimer: () => void;
  resumeRestTimer: () => void;
  skipRestTimer: () => void;
  addRestTime: (seconds: number) => void;
  /** Recalcula cronómetro y descanso contra el reloj. Lo llama el ticker cada segundo. */
  tick: () => void;
}

const TICK_MS = 1000;

const IDLE_REST_TIMER: RestTimer = {
  status: 'idle',
  exerciseId: null,
  totalSeconds: 0,
  remainingSeconds: 0,
  endsAt: null,
};

const INITIAL_STATE = {
  activeWorkout: null,
  elapsedSeconds: 0,
  restTimer: IDLE_REST_TIMER,
  restCompletedAt: null,
  suggestions: {},
  isLoading: false,
  isSaving: false,
  error: null,
} satisfies Partial<WorkoutState>;

// ---------------------------------------------------------------------------
// Helpers puros
// ---------------------------------------------------------------------------

type Prescription = Pick<
  RoutineExercise,
  'exerciseId' | 'targetSets' | 'repRangeMin' | 'repRangeMax' | 'weightIncrementKg'
> &
  Partial<GripSelection> & { exercise: Pick<Exercise, 'equipment'> };

const secondsSince = (iso: ISODateString, now: number): number =>
  Math.max(0, Math.floor((now - Date.parse(iso)) / 1000));

const FALLBACK_NOTE = 'Sin historial con este agarre: parte de tu última sesión sin agarre registrado.';

/**
 * Sugerencias en paralelo a partir de la última sesión finalizada de cada ejercicio, hecha con el
 * mismo agarre. Si con ese agarre no hay nada pero sí sesiones anteriores sin agarre registrado (lo
 * de antes de que existiera la opción), se parte de ellas para no perder la referencia.
 * El incremento sale de la rutina o, si no está configurado, del equipamiento
 * (máquinas/poleas +5 kg, el resto +2,5 kg; en lb, +10 y +5 lb).
 */
async function computeSuggestions(
  repos: Repositories,
  prescriptions: readonly Prescription[],
  userId: UUID,
): Promise<Record<UUID, ProgressionSuggestion>> {
  const { profile, bodyWeights } = useProfileStore.getState();
  const unit = profile.weightUnit;
  const loadProfile = {
    sex: profile.sex,
    experience: profile.experience,
    bodyWeightKg: bodyWeights[0]?.weightKg ?? null,
    weightUnit: unit,
  };
  const entries = await Promise.all(
    prescriptions.map(async (p) => {
      let grip = toGripSelection(p);
      let last = await repos.workouts.getLastSessionForExercise(p.exerciseId, userId, null, grip);
      let usedLegacyHistory = false;
      if (!last && hasGrip(grip)) {
        grip = NO_GRIP;
        last = await repos.workouts.getLastSessionForExercise(p.exerciseId, userId, null, grip);
        usedLegacyHistory = last !== null;
      }
      // Hecho más tarde de lo habitual: también hace falta la sesión anterior (ver la progresión).
      const previous =
        last?.positionShift === 'later'
          ? await repos.workouts.getLastSessionForExercise(p.exerciseId, userId, last.workoutLog.startedAt, grip)
          : null;
      // Un incremento propio de la rutina se respeta; el default va en pasos de la unidad del usuario.
      const weightIncrementKg =
        p.weightIncrementKg ?? defaultIncrementForUnit(getWeightIncrementKg(p.exercise.equipment), unit);
      const progression = calculatePositionAwareProgression(
        { ...p, weightIncrementKg },
        { sets: last?.sets ?? [], positionShift: last?.positionShift ?? null, previousSets: previous?.sets },
      );
      const suggestion: ProgressionSuggestion = usedLegacyHistory
        ? { ...progression, note: progression.note ?? FALLBACK_NOTE }
        : progression;
      // Sin historial: peso inicial estimado según el perfil (si se puede estimar).
      const startingLoad =
        suggestion.action === 'start'
          ? estimateStartingLoad(
              { exerciseId: p.exerciseId, equipment: p.exercise.equipment, repRangeMax: p.repRangeMax, incrementKg: weightIncrementKg },
              loadProfile,
            )
          : null;
      return [p.exerciseId, startingLoad ? applyStartingLoad(suggestion, startingLoad) : suggestion] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/** Series iniciales precargadas con la sugerencia (peso 0 si no hay historial). */
const setsFromSuggestion = (suggestion: ProgressionSuggestion, grip: GripSelection): ActiveSet[] =>
  suggestion.sets.map((s) => ({
    id: generateId(),
    setNumber: s.setNumber,
    weightKg: s.weightKg ?? 0,
    reps: s.targetReps,
    isCompleted: false,
    isWarmup: false,
    setType: 'normal',
    rpe: null,
    completedAt: null,
    grip: grip.grip,
    gripWidth: grip.gripWidth,
  }));

const toSetDrafts = (workout: ActiveWorkout): NewSetLogDraft[] =>
  workout.exercises.flatMap((ex) =>
    ex.sets.map((s) => ({
      id: s.id,
      exerciseId: ex.exercise.id,
      routineExerciseId: ex.routineExerciseId,
      setNumber: s.setNumber,
      weightKg: s.weightKg,
      reps: s.reps,
      isCompleted: s.isCompleted,
      isWarmup: s.isWarmup,
      setType: s.setType,
      rpe: s.rpe,
      completedAt: s.completedAt,
      grip: s.grip,
      gripWidth: s.gripWidth,
    })),
  );

function findSet(workout: ActiveWorkout, setId: UUID): { exercise: ActiveExercise; set: ActiveSet } {
  for (const exercise of workout.exercises) {
    const set = exercise.sets.find((s) => s.id === setId);
    if (set) return { exercise, set };
  }
  throw new Error(`La serie ${setId} no existe en la sesión activa.`);
}

function validateSetUpdate(fields: SetUpdate): void {
  if (fields.weightKg !== undefined && (!Number.isFinite(fields.weightKg) || fields.weightKg < 0)) {
    throw new Error('El peso no puede ser negativo.');
  }
  if (fields.reps !== undefined && (!Number.isInteger(fields.reps) || fields.reps < 0)) {
    throw new Error('Las repeticiones deben ser un entero mayor o igual a 0.');
  }
  if (fields.rpe != null && (fields.rpe < 1 || fields.rpe > 10)) {
    throw new Error('El RPE debe estar entre 1 y 10.');
  }
}

/**
 * Agrega series de calentamiento (al principio) al primer ejercicio con peso de cada grupo
 * muscular. Muta `exercises`: se usa solo al armar la sesión, antes de publicarla.
 */
function addWarmupSets(exercises: ActiveExercise[], suggestions: Record<UUID, ProgressionSuggestion>): void {
  const unit = useProfileStore.getState().profile.weightUnit;
  const candidates = exercises.map((ex) => ({
    exercise: ex.exercise,
    workingWeightKg: suggestions[ex.exercise.id]?.suggestedWeightKg ?? 0,
  }));
  for (const index of exercisesToWarmUp(candidates)) {
    const ex = exercises[index];
    const working = candidates[index]?.workingWeightKg ?? 0;
    if (!ex) continue;
    const incrementKg = ex.weightIncrementKg ?? defaultIncrementForUnit(getWeightIncrementKg(ex.exercise.equipment), unit);
    const warmups: ActiveSet[] = buildWarmupSets(working, incrementKg, ex.exercise.equipment).map((w) => ({
      id: generateId(),
      setNumber: 0,
      weightKg: w.weightKg,
      reps: w.reps,
      isCompleted: false,
      isWarmup: true,
      setType: 'warmup',
      rpe: null,
      completedAt: null,
      grip: ex.grip,
      gripWidth: ex.gripWidth,
    }));
    exercises[index] = {
      ...ex,
      sets: [...warmups, ...ex.sets].map((s, i) => ({ ...s, setNumber: i + 1 })),
    };
  }
}

/** Reconstruye la sesión activa desde la DB (para retomarla tras un cierre inesperado). */
async function rebuildActiveWorkout(
  repos: Repositories,
  workout: WorkoutWithSets,
  day: SplitDayWithExercises | null,
): Promise<ActiveWorkout> {
  const setsByExercise = new Map<UUID, WorkoutWithSets['sets']>();
  for (const set of workout.sets) {
    setsByExercise.set(set.exerciseId, [...(setsByExercise.get(set.exerciseId) ?? []), set]);
  }

  const exercises: ActiveExercise[] = [];
  for (const [exerciseId, sets] of setsByExercise) {
    const routineExercise =
      day?.exercises.find((re) => re.id === sets[0]?.routineExerciseId) ??
      day?.exercises.find((re) => re.exerciseId === exerciseId);
    // Un reemplazo ocupa el lugar (routine_exercise_id) de otro ejercicio: se usa el suyo.
    const exercise =
      routineExercise?.exerciseId === exerciseId ? routineExercise.exercise : await repos.exercises.getById(exerciseId);
    if (!exercise) continue;

    const config = routineExercise ?? DEFAULT_EXERCISE_CONFIG;
    // El agarre vigente es el de la última serie (si se cambió a mitad de sesión, queda el nuevo).
    const lastSet = sets[sets.length - 1];
    exercises.push({
      exercise,
      routineExerciseId: routineExercise?.id ?? null,
      targetSets: config.targetSets,
      repRangeMin: config.repRangeMin,
      repRangeMax: config.repRangeMax,
      restSeconds: config.restSeconds,
      weightIncrementKg: config.weightIncrementKg ?? null,
      supersetGroup: routineExercise?.supersetGroup ?? null,
      grip: lastSet?.grip ?? null,
      gripWidth: lastSet?.gripWidth ?? null,
      sets: sets.map((s) => ({
        id: s.id,
        setNumber: s.setNumber,
        weightKg: s.weightKg,
        reps: s.reps,
        isCompleted: s.isCompleted,
        isWarmup: s.isWarmup,
        setType: s.setType,
        rpe: s.rpe,
        completedAt: s.completedAt,
        grip: s.grip,
        gripWidth: s.gripWidth,
      })),
    });
  }

  return {
    id: workout.id,
    splitDayId: workout.splitDayId,
    splitDayName: workout.splitDayName,
    startedAt: workout.startedAt,
    notes: workout.notes,
    exercises: sortByExecution(exercises),
  };
}

/**
 * Orden al retomar una sesión: primero los ejercicios ya empezados, en el orden en que se
 * hicieron (así se conserva si se movieron), y después el resto en el orden de la rutina.
 */
function sortByExecution(exercises: readonly ActiveExercise[]): ActiveExercise[] {
  const firstCompletedAt = (ex: ActiveExercise) =>
    ex.sets.reduce<string | null>(
      (first, s) => (s.completedAt && (first === null || s.completedAt < first) ? s.completedAt : first),
      null,
    );
  return exercises
    .map((ex, index) => ({ ex, index, startedAt: firstCompletedAt(ex) }))
    .sort((a, b) => {
      if (a.startedAt && b.startedAt) return a.startedAt.localeCompare(b.startedAt);
      if (a.startedAt || b.startedAt) return a.startedAt ? -1 : 1;
      return a.index - b.index;
    })
    .map(({ ex }) => ex);
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

export const useWorkoutStore = create<WorkoutState>()((set, get) => {
  // --- Ticker (cronómetro + descanso) -------------------------------------
  let ticker: ReturnType<typeof setInterval> | null = null;

  const startTicker = (): void => {
    stopTicker();
    ticker = setInterval(() => get().tick(), TICK_MS);
  };

  const stopTicker = (): void => {
    if (ticker !== null) clearInterval(ticker);
    ticker = null;
  };

  // --- Autoguardado ---------------------------------------------------------
  // Nunca hay dos transacciones en vuelo, y los cambios que llegan mientras se guarda
  // se agrupan en un único guardado posterior con el estado más reciente.
  let saveLoop: Promise<void> | null = null;
  let saveRequested = false;
  let finishing = false;

  const persist = async (workout: ActiveWorkout, finishedAt: ISODateString | null) => {
    const { workouts } = await getRepositories();
    return workouts.saveWorkout(
      {
        id: workout.id,
        splitDayId: workout.splitDayId,
        splitDayName: workout.splitDayName,
        startedAt: workout.startedAt,
        finishedAt,
        notes: workout.notes,
      },
      toSetDrafts(workout),
      requireUserId(),
    );
  };

  const requestSave = (): Promise<void> => {
    saveRequested = true;
    saveLoop ??= (async () => {
      set({ isSaving: true });
      try {
        while (saveRequested) {
          saveRequested = false;
          const workout = get().activeWorkout;
          if (!workout) break;
          await persist(workout, null);
        }
        set({ error: null });
      } catch (error) {
        log.warn('Autoguardado falló');
        set({ error: `No se pudo guardar: ${toErrorMessage(error)}` });
      } finally {
        set({ isSaving: false });
        saveLoop = null;
      }
    })();
    return saveLoop;
  };

  // --- Mutaciones inmutables --------------------------------------------------
  const requireMutableWorkout = (): ActiveWorkout => {
    const workout = get().activeWorkout;
    if (!workout) throw new Error('No hay una sesión en curso.');
    if (finishing) throw new Error('La sesión se está finalizando.');
    return workout;
  };

  /**
   * Reemplaza solo el ejercicio que cumple `match`; el resto conserva su referencia
   * (las tarjetas memoizadas de los demás ejercicios no se vuelven a renderizar).
   */
  const mutateExercise = (
    match: (exercise: ActiveExercise) => boolean,
    recipe: (exercise: ActiveExercise) => ActiveExercise,
  ): void => {
    const workout = requireMutableWorkout();
    set({
      activeWorkout: {
        ...workout,
        exercises: workout.exercises.map((ex) => (match(ex) ? recipe(ex) : ex)),
      },
    });
  };

  const applySetUpdate = (setLogId: UUID, fields: SetUpdate): void => {
    validateSetUpdate(fields);
    findSet(requireMutableWorkout(), setLogId); // valida que exista

    mutateExercise(
      (ex) => ex.sets.some((s) => s.id === setLogId),
      (ex) => ({
        ...ex,
        sets: ex.sets.map((s) => {
          if (s.id !== setLogId) return s;
          const next = { ...s, ...fields };
          if (fields.setType !== undefined) next.isWarmup = fields.setType === 'warmup';
          if (fields.isCompleted !== undefined) {
            next.completedAt = fields.isCompleted ? (s.completedAt ?? nowISO()) : null;
          }
          return next;
        }),
      }),
    );
  };

  // --- Notificación de fin de descanso (app minimizada / pantalla bloqueada) ---
  const exerciseNameOf = (exerciseId: UUID | null): string | null =>
    get().activeWorkout?.exercises.find((e) => e.exercise.id === exerciseId)?.exercise.name ?? null;

  const scheduleRestNotification = (seconds: number): void => {
    void getRestNotifier().schedule(seconds, exerciseNameOf(get().restTimer.exerciseId));
  };

  const cancelRestNotification = (): void => {
    void getRestNotifier().cancel();
  };

  const startRestTimer = (exerciseId: UUID, seconds: number): void => {
    set({
      restTimer:
        seconds > 0
          ? {
              status: 'running',
              exerciseId,
              totalSeconds: seconds,
              remainingSeconds: seconds,
              endsAt: Date.now() + seconds * 1000,
            }
          : IDLE_REST_TIMER,
    });
    if (seconds > 0) scheduleRestNotification(seconds);
    else cancelRestNotification();
  };

  // --- Aviso de sesión abierta sin actividad ---------------------------------
  const touchActivity = (): void => {
    void rescheduleInactivityReminders(useSettingsStore.getState().inactivityReminders);
  };

  const resetSession = (): void => {
    stopTicker();
    cancelRestNotification();
    void cancelInactivityReminders();
    set({ ...INITIAL_STATE });
  };

  return {
    ...INITIAL_STATE,

    startWorkoutFromRoutineDay: async (routineDayId, { warmup = false } = {}) => {
      if (get().activeWorkout) throw new Error('Ya hay una sesión en curso.');
      set({ isLoading: true, error: null });

      try {
        const userId = requireUserId();
        const repos = await getRepositories();
        const day = await repos.routines.getDayById(routineDayId, userId);
        if (!day) throw new Error('El día de rutina no existe.');

        const suggestions = await computeSuggestions(repos, day.exercises, userId);
        // Pide el permiso al empezar, no en medio del primer descanso.
        void prepareRestNotifications();

        const exercises: ActiveExercise[] = day.exercises.map((re) => {
          const suggestion = suggestions[re.exerciseId];
          return {
            exercise: re.exercise,
            routineExerciseId: re.id,
            targetSets: re.targetSets,
            repRangeMin: re.repRangeMin,
            repRangeMax: re.repRangeMax,
            restSeconds: re.restSeconds,
            weightIncrementKg: re.weightIncrementKg,
            supersetGroup: re.supersetGroup,
            grip: re.grip,
            gripWidth: re.gripWidth,
            sets: suggestion ? setsFromSuggestion(suggestion, re) : [],
          };
        });
        if (warmup) addWarmupSets(exercises, suggestions);

        const startedAt = nowISO();
        const draft: Omit<ActiveWorkout, 'id'> = {
          splitDayId: day.id,
          splitDayName: day.name,
          startedAt,
          notes: null,
          exercises,
        };

        // Primer guardado sin id: el repositorio crea la sesión y devuelve su id.
        const { workouts } = repos;
        const saved = await workouts.saveWorkout(
          { splitDayId: day.id, splitDayName: day.name, startedAt, finishedAt: null },
          toSetDrafts({ ...draft, id: '' }),
          userId,
        );

        set({
          activeWorkout: { ...draft, id: saved.id },
          suggestions,
          elapsedSeconds: 0,
          restTimer: IDLE_REST_TIMER,
          isLoading: false,
        });
        startTicker();
        touchActivity();
        log.info(`Sesión iniciada: ${day.name} (${saved.id})`);
        log.debug(
          'Sugerencias:',
          Object.values(suggestions).map((s) => `${s.action} ${s.suggestedWeightKg ?? '-'} kg`),
        );
      } catch (error) {
        log.warn('No se pudo iniciar la sesión');
        set({ isLoading: false, error: toErrorMessage(error) });
        throw error;
      }
    },

    updateSet: (setLogId, fields) => {
      applySetUpdate(setLogId, fields);
      return requestSave();
    },

    completeSet: (setLogId) => {
      const workout = get().activeWorkout;
      if (!workout) throw new Error('No hay una sesión en curso.');
      const { exercise, set: current } = findSet(workout, setLogId);
      if (current.isCompleted) return Promise.resolve();

      applySetUpdate(setLogId, { isCompleted: true });
      // En una superserie se pasa al siguiente ejercicio sin descanso.
      const exercises = get().activeWorkout?.exercises ?? [];
      const index = exercises.findIndex((ex) => ex.exercise.id === exercise.exercise.id);
      if (shouldRestAfterSet(exercises, index)) startRestTimer(exercise.exercise.id, exercise.restSeconds);
      else set({ restTimer: IDLE_REST_TIMER });
      touchActivity();
      return requestSave();
    },

    addSet: (exerciseId) => {
      const workout = requireMutableWorkout();
      if (!workout.exercises.some((ex) => ex.exercise.id === exerciseId)) {
        throw new Error(`El ejercicio ${exerciseId} no está en la sesión.`);
      }

      mutateExercise(
        (ex) => ex.exercise.id === exerciseId,
        (ex) => {
          const last = ex.sets[ex.sets.length - 1];
          const suggestedWeight = get().suggestions[exerciseId]?.suggestedWeightKg ?? 0;
          return {
            ...ex,
            sets: [
              ...ex.sets,
              {
                id: generateId(),
                setNumber: ex.sets.length + 1,
                weightKg: last?.weightKg ?? suggestedWeight,
                reps: last?.reps ?? ex.repRangeMin,
                isCompleted: false,
                isWarmup: false,
                setType: 'normal',
                rpe: null,
                completedAt: null,
                grip: ex.grip,
                gripWidth: ex.gripWidth,
              },
            ],
          };
        },
      );
      return requestSave();
    },

    removeSet: (setLogId) => {
      findSet(requireMutableWorkout(), setLogId);
      mutateExercise(
        (ex) => ex.sets.some((s) => s.id === setLogId),
        (ex) => ({
          ...ex,
          // Renumera para mantener 1..N sin huecos (set_number es único por ejercicio).
          sets: ex.sets
            .filter((s) => s.id !== setLogId)
            .map((s, index) => (s.setNumber === index + 1 ? s : { ...s, setNumber: index + 1 })),
        }),
      );
      return requestSave();
    },

    moveExercise: (exerciseId, toIndex) => {
      const workout = requireMutableWorkout();
      const from = workout.exercises.findIndex((ex) => ex.exercise.id === exerciseId);
      if (from === -1) throw new Error(`El ejercicio ${exerciseId} no está en la sesión.`);
      const to = Math.min(Math.max(toIndex, 0), workout.exercises.length - 1);
      if (to === from) return;

      const exercises = [...workout.exercises];
      const [moved] = exercises.splice(from, 1);
      if (moved) exercises.splice(to, 0, moved);
      set({ activeWorkout: { ...workout, exercises } });
    },

    getReplacementOptions: async (exerciseId) => {
      const workout = requireMutableWorkout();
      const current = workout.exercises.find((ex) => ex.exercise.id === exerciseId);
      if (!current) throw new Error(`El ejercicio ${exerciseId} no está en la sesión.`);

      const userId = requireUserId();
      const repos = await getRepositories();
      const catalog = await repos.exercises.getAll(userId);
      const inSession = new Set(workout.exercises.map((ex) => ex.exercise.id));
      const { trainingLocation, injuries } = useProfileStore.getState().profile;
      const alternatives = getExerciseAlternatives(current.exercise, catalog, inSession, 5, {
        equipment: availableEquipment(trainingLocation),
        injuries,
      });

      const suggestions = await computeSuggestions(
        repos,
        alternatives.map((exercise) => ({
          ...current,
          ...clampGrip(current, getGripOptions(exercise)),
          exercise,
          exerciseId: exercise.id,
          weightIncrementKg: null,
        })),
        userId,
      );
      return alternatives.flatMap((exercise) => {
        const suggestion = suggestions[exercise.id];
        return suggestion ? [{ exercise, suggestion }] : [];
      });
    },

    replaceExercise: async (exerciseId, replacement) => {
      const workout = requireMutableWorkout();
      const current = workout.exercises.find((ex) => ex.exercise.id === exerciseId);
      if (!current) throw new Error(`El ejercicio ${exerciseId} no está en la sesión.`);
      if (current.sets.some((s) => s.isCompleted)) {
        throw new Error('Ese ejercicio ya tiene series completadas: no se puede reemplazar.');
      }
      if (workout.exercises.some((ex) => ex.exercise.id === replacement.id)) {
        throw new Error(`${replacement.name} ya está en la sesión.`);
      }

      const repos = await getRepositories();
      // El agarre se conserva solo si el reemplazo lo admite (Supino no existe en un press de banca).
      const grip = clampGrip(current, getGripOptions(replacement));
      const prescription = {
        ...current,
        ...grip,
        exercise: replacement,
        exerciseId: replacement.id,
        weightIncrementKg: null,
      };
      const suggestion = (await computeSuggestions(repos, [prescription], requireUserId()))[replacement.id];

      // La sesión pudo cambiar mientras se calculaba la sugerencia: se aplica sobre la actual.
      mutateExercise(
        (ex) => ex.exercise.id === exerciseId,
        (ex) => ({
          ...ex,
          exercise: replacement,
          // El incremento configurado era para la máquina original: el reemplazo usa el de su equipamiento.
          weightIncrementKg: null,
          ...grip,
          sets: suggestion ? setsFromSuggestion(suggestion, grip) : [],
        }),
      );
      if (suggestion) set({ suggestions: { ...get().suggestions, [replacement.id]: suggestion } });
      log.info(`Reemplazo: ${current.exercise.name} → ${replacement.name}`);
      await requestSave();
    },

    setExerciseGrip: async (exerciseId, selection) => {
      const workout = requireMutableWorkout();
      const current = workout.exercises.find((ex) => ex.exercise.id === exerciseId);
      if (!current) throw new Error(`El ejercicio ${exerciseId} no está en la sesión.`);

      const next = clampGrip(selection, getGripOptions(current.exercise));
      if (sameGrip(current, next)) return;

      const started = current.sets.some((s) => s.isCompleted);
      // Sin series hechas, el peso y las reps sugeridos dependen del historial del nuevo agarre.
      const suggestion = started
        ? undefined
        : (await computeSuggestions(await getRepositories(), [{ ...current, ...next, exerciseId }], requireUserId()))[exerciseId];

      // La sesión pudo cambiar mientras se calculaba la sugerencia: se aplica sobre la actual.
      mutateExercise(
        (ex) => ex.exercise.id === exerciseId,
        (ex) => {
          let workingIndex = 0;
          return {
            ...ex,
            ...next,
            sets: ex.sets.map((s) => {
              // Lo ya completado conserva el agarre con el que se hizo.
              if (s.isCompleted) return s;
              const suggested = s.isWarmup ? undefined : suggestion?.sets[workingIndex++];
              return {
                ...s,
                ...next,
                ...(suggested && { weightKg: suggested.weightKg ?? s.weightKg, reps: suggested.targetReps }),
              };
            }),
          };
        },
      );
      if (suggestion) set({ suggestions: { ...get().suggestions, [exerciseId]: suggestion } });
      log.info(`Agarre de ${current.exercise.name}: ${describeGrip(next) ?? 'sin especificar'}`);
      await requestSave();
    },

    finishWorkout: async () => {
      const workout = get().activeWorkout;
      if (!workout) throw new Error('No hay una sesión en curso.');

      finishing = true;
      stopTicker();
      set({ restTimer: IDLE_REST_TIMER, isSaving: true });
      cancelRestNotification();
      try {
        await saveLoop; // que termine cualquier autoguardado en curso
        const saved = await persist(get().activeWorkout ?? workout, nowISO());
        log.info(`Sesión finalizada: ${saved.splitDayName} · ${saved.sets.filter((s) => s.isCompleted).length} series`);
        resetSession();
        return saved;
      } catch (error) {
        log.warn('No se pudo finalizar');
        set({ isSaving: false, error: `No se pudo finalizar: ${toErrorMessage(error)}` });
        startTicker();
        throw error;
      } finally {
        finishing = false;
      }
    },

    discardWorkout: async () => {
      const workout = get().activeWorkout;
      if (!workout) return;
      finishing = true;
      stopTicker();
      // Un autoguardado pendiente no debe escribir sobre una sesión que se está borrando:
      // solo se espera la escritura que ya está en vuelo.
      saveRequested = false;
      cancelRestNotification();
      try {
        await saveLoop;
        const { workouts } = await getRepositories();
        await workouts.softDeleteWorkout(workout.id, requireUserId());
        resetSession();
      } catch (error) {
        set({ error: toErrorMessage(error) });
        startTicker();
        throw error;
      } finally {
        finishing = false;
      }
    },

    resumeWorkoutIfActive: async () => {
      if (get().activeWorkout) return true;
      set({ isLoading: true, error: null });

      try {
        const userId = requireUserId();
        const repos = await getRepositories();
        const workout = await repos.workouts.getActiveWorkout(userId);
        if (!workout) {
          set({ isLoading: false });
          return false;
        }

        const day = workout.splitDayId
          ? await repos.routines.getDayById(workout.splitDayId, userId)
          : null;
        const activeWorkout = await rebuildActiveWorkout(repos, workout, day);
        log.info(`Sesión en curso retomada: ${activeWorkout.splitDayName} (${activeWorkout.id})`);
        const suggestions = await computeSuggestions(
          repos,
          activeWorkout.exercises.map((ex) => ({ ...ex, exerciseId: ex.exercise.id })),
          userId,
        );

        set({
          activeWorkout,
          suggestions,
          elapsedSeconds: secondsSince(activeWorkout.startedAt, Date.now()),
          restTimer: IDLE_REST_TIMER,
          isLoading: false,
        });
        startTicker();
        touchActivity();
        return true;
      } catch (error) {
        set({ isLoading: false, error: toErrorMessage(error) });
        return false;
      }
    },

    pauseRestTimer: () => {
      const { restTimer } = get();
      if (restTimer.status !== 'running' || restTimer.endsAt === null) return;
      set({
        restTimer: {
          ...restTimer,
          status: 'paused',
          remainingSeconds: Math.max(0, Math.ceil((restTimer.endsAt - Date.now()) / 1000)),
          endsAt: null,
        },
      });
      cancelRestNotification();
    },

    resumeRestTimer: () => {
      const { restTimer } = get();
      if (restTimer.status !== 'paused') return;
      set({
        restTimer: {
          ...restTimer,
          status: 'running',
          endsAt: Date.now() + restTimer.remainingSeconds * 1000,
        },
      });
      scheduleRestNotification(restTimer.remainingSeconds);
    },

    skipRestTimer: () => {
      set({ restTimer: IDLE_REST_TIMER });
      cancelRestNotification();
    },

    addRestTime: (seconds) => {
      const { restTimer } = get();
      if (restTimer.status === 'idle') return;
      const remainingSeconds = Math.max(0, restTimer.remainingSeconds + seconds);
      const endsAt = restTimer.endsAt === null ? null : restTimer.endsAt + seconds * 1000;
      set({
        restTimer: {
          ...restTimer,
          totalSeconds: Math.max(0, restTimer.totalSeconds + seconds),
          remainingSeconds,
          endsAt,
        },
      });
      // Pausado no hay notificación programada; corriendo, se reprograma al nuevo fin.
      if (endsAt !== null) scheduleRestNotification((endsAt - Date.now()) / 1000);
    },

    tick: () => {
      const { activeWorkout, restTimer, elapsedSeconds } = get();
      if (!activeWorkout) return;

      const now = Date.now();
      const nextElapsed = secondsSince(activeWorkout.startedAt, now);
      let nextRest = restTimer;
      let restCompleted = false;

      if (restTimer.status === 'running' && restTimer.endsAt !== null) {
        const remainingSeconds = Math.max(0, Math.ceil((restTimer.endsAt - now) / 1000));
        restCompleted = remainingSeconds === 0;
        if (restCompleted) nextRest = IDLE_REST_TIMER;
        else if (remainingSeconds !== restTimer.remainingSeconds) nextRest = { ...restTimer, remainingSeconds };
      }

      // Evita renders si nada cambió.
      if (nextElapsed !== elapsedSeconds || nextRest !== restTimer) {
        set({
          elapsedSeconds: nextElapsed,
          restTimer: nextRest,
          ...(restCompleted && { restCompletedAt: now }),
        });
      }
    },
  };
});
