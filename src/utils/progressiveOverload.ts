import type {
  Equipment,
  PositionShift,
  ProgressionSuggestion,
  RoutineExercise,
  SetLog,
  SetSuggestion,
  UUID,
} from '../types/types';

/**
 * Doble progresión, serie por serie (rango de reps fijo, ej. 6-8):
 * - Cada serie se compara con la misma serie de la sesión anterior (1 con 1, 2 con 2…).
 * - Si esa serie llegó al tope del rango, sube SU peso y vuelve al piso del rango.
 *   Si sobró margen, el salto puede ser doble (ver `getIncrementSteps`).
 * - Si no, mantiene su peso y apunta a +1/+2 reps.
 * Así las series pueden quedar con pesos distintos (ej. 42,5×6, 42,5×6, 40×8) y, cuando
 * todas llegan al tope, suben juntas.
 *
 * Funciones puras: sin acceso a DB ni estado, fáciles de testear.
 */

export const DEFAULT_WEIGHT_INCREMENT_KG = 2.5;

/**
 * Incremento por equipamiento. Las máquinas y poleas suben de a placas de 5 kg;
 * mancuernas, barra y el resto usan el default (2,5 kg).
 */
export const WEIGHT_INCREMENT_BY_EQUIPMENT: Readonly<Partial<Record<Equipment, number>>> = {
  machine: 5,
  cable: 5,
};

/** Incremento a usar para un ejercicio: el configurado en la rutina, o el de su equipamiento. */
export function getWeightIncrementKg(equipment: Equipment, override: number | null = null): number {
  return override ?? WEIGHT_INCREMENT_BY_EQUIPMENT[equipment] ?? DEFAULT_WEIGHT_INCREMENT_KG;
}

export interface ProgressionOptions {
  /** Incremento usado si el RoutineExercise no define uno propio. */
  defaultIncrementKg?: number;
  /** A partir de cuántas reps de distancia al tope se sugiere +2 en vez de +1. */
  bigGapThreshold?: number;
  /** Permite saltar el doble del incremento cuando sobró margen (ver `getIncrementSteps`). Default: true. */
  allowDoubleJump?: boolean;
}

type Prescription = Pick<
  RoutineExercise,
  'exerciseId' | 'targetSets' | 'repRangeMin' | 'repRangeMax' | 'weightIncrementKg'
>;

type PerformedSet = Pick<SetLog, 'setNumber' | 'weightKg' | 'reps' | 'isCompleted' | 'isWarmup'> &
  Partial<Pick<SetLog, 'setType'>>;

/** Evita artefactos de punto flotante (ej. 22.500000000000004). */
const roundKg = (kg: number): number => Math.round(kg * 100) / 100;

const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

function assertValidPrescription(p: Prescription): void {
  if (!Number.isInteger(p.targetSets) || p.targetSets < 1) {
    throw new RangeError(`targetSets inválido: ${p.targetSets}`);
  }
  if (p.repRangeMin < 1 || p.repRangeMax < p.repRangeMin) {
    throw new RangeError(`Rango de reps inválido: ${p.repRangeMin}-${p.repRangeMax}`);
  }
  if (p.weightIncrementKg !== null && p.weightIncrementKg <= 0) {
    throw new RangeError(`weightIncrementKg inválido: ${p.weightIncrementKg}`);
  }
}

/** Series efectivas: completadas y que no son de calentamiento, ordenadas. */
export function getWorkingSets<T extends PerformedSet>(sets: readonly T[]): T[] {
  return sets
    .filter((s) => s.isCompleted && !s.isWarmup)
    .sort((a, b) => a.setNumber - b.setNumber);
}

/**
 * Series que se comparan para progresar: las efectivas sin las descendentes (una descendente
 * es trabajo extra con menos peso y desarmaría la comparación serie por serie).
 */
export function getProgressionSets<T extends PerformedSet>(sets: readonly T[]): T[] {
  return getWorkingSets(sets).filter((s) => s.setType !== 'drop');
}

/** Peso de trabajo = el mayor peso usado en series efectivas (referencia para mostrar). */
export function getWorkingWeight(workingSets: readonly PerformedSet[]): number | null {
  if (workingSets.length === 0) return null;
  return Math.max(...workingSets.map((s) => s.weightKg));
}

/** Reps a sumar en una serie que todavía no llegó al tope. */
function repStep(previousReps: number, repRangeMax: number, bigGapThreshold: number): number {
  return repRangeMax - previousReps >= bigGapThreshold ? 2 : 1;
}

/** 1RM estimado con la fórmula de Epley: peso × (1 + reps / 30). */
export function estimateOneRepMax(weightKg: number, reps: number): number {
  return weightKg * (1 + reps / 30);
}

/** Reps que se pueden hacer con `weightKg` según un 1RM estimado (Epley invertida). */
export function estimateRepsAt(oneRepMaxKg: number, weightKg: number): number {
  return weightKg > 0 ? 30 * (oneRepMaxKg / weightKg - 1) : 0;
}

/**
 * Cuántos incrementos subir (1 o 2) al llegar al tope del rango.
 * Se salta el doble (p. ej. +5 kg en barra en vez de +2,5) si, según el 1RM estimado con la
 * PEOR serie de la sesión anterior, con ese peso todavía se llegaría al piso del rango con
 * 1 rep de margen. En la práctica pasa cuando sobraron reps por encima del tope, o con
 * rangos amplios y pesos altos; en mancuernas livianas o máquinas (+10 kg) casi nunca.
 */
export function getIncrementSteps(
  workingWeightKg: number,
  worstReps: number,
  incrementKg: number,
  repRangeMin: number,
): 1 | 2 {
  if (workingWeightKg <= 0) return 1; // peso corporal: el lastre sube de a un incremento
  const oneRepMax = estimateOneRepMax(workingWeightKg, worstReps);
  const repsWithDoubleJump = estimateRepsAt(oneRepMax, workingWeightKg + 2 * incrementKg);
  return repsWithDoubleJump >= repRangeMin + 1 ? 2 : 1;
}

/**
 * Calcula la sugerencia para un ejercicio a partir de las series de la sesión anterior
 * de ese mismo ejercicio (en el mismo día de rutina).
 */
export function calculateProgression(
  prescription: Prescription,
  previousSets: readonly PerformedSet[],
  options: ProgressionOptions = {},
): ProgressionSuggestion {
  assertValidPrescription(prescription);

  const { targetSets, repRangeMin, repRangeMax, exerciseId } = prescription;
  const increment =
    prescription.weightIncrementKg ?? options.defaultIncrementKg ?? DEFAULT_WEIGHT_INCREMENT_KG;
  const bigGapThreshold = options.bigGapThreshold ?? 3;

  const workingSets = getProgressionSets(previousSets);
  const workingWeight = getWorkingWeight(workingSets);

  // Sin historial → el usuario define el peso inicial.
  if (workingWeight === null) {
    return {
      exerciseId,
      action: 'start',
      previousWeightKg: null,
      suggestedWeightKg: null,
      sets: buildSets(targetSets, () => ({ weightKg: null, targetReps: repRangeMin })),
      message: `Primera sesión: elegí un peso con el que llegues a ${repRangeMin}-${repRangeMax} reps.`,
    };
  }

  // Progresión serie por serie: cada serie se compara con la misma serie de la sesión anterior.
  // Si en la sesión anterior se hicieron menos series, las que faltan toman la última realizada.
  const lastWorkingSet = workingSets[workingSets.length - 1];
  let increased = 0;
  let doubled = false;
  const sets = buildSets(targetSets, (index) => {
    const reference = workingSets[index] ?? lastWorkingSet;
    if (!reference) return { weightKg: null, targetReps: repRangeMin };

    if (reference.reps >= repRangeMax) {
      const steps =
        options.allowDoubleJump === false
          ? 1
          : getIncrementSteps(reference.weightKg, reference.reps, increment, repRangeMin);
      increased += 1;
      if (steps === 2) doubled = true;
      return { weightKg: roundKg(reference.weightKg + increment * steps), targetReps: repRangeMin };
    }

    const target = reference.reps + repStep(reference.reps, repRangeMax, bigGapThreshold);
    return { weightKg: reference.weightKg, targetReps: clamp(target, repRangeMin, repRangeMax) };
  });

  const suggestedWeight = Math.max(...sets.map((s) => s.weightKg ?? 0));
  const describe = (list: readonly SetSuggestion[]) =>
    list.map((s) => `${s.weightKg ?? 0} kg × ${s.targetReps}`).join(' / ');

  if (increased === 0) {
    return {
      exerciseId,
      action: 'increase_reps',
      previousWeightKg: workingWeight,
      suggestedWeightKg: suggestedWeight,
      sets,
      message: `Mantené los pesos e intentá sumar reps: ${describe(sets)}.`,
    };
  }

  const allIncreased = increased === targetSets;
  const uniform = new Set(sets.map((s) => s.weightKg)).size === 1;
  const jump = roundKg(suggestedWeight - workingWeight);
  return {
    exerciseId,
    action: 'increase_weight',
    previousWeightKg: workingWeight,
    suggestedWeightKg: suggestedWeight,
    sets,
    message:
      allIncreased && uniform
        ? `${doubled ? '¡Te sobró margen!' : '¡Tope alcanzado!'} Subí a ${suggestedWeight} kg (+${jump}) y apuntá a ${repRangeMin} reps.`
        : `Subí el peso en las series que llegaron al tope: ${describe(sets)}.`,
  };
}

function buildSets(
  count: number,
  build: (index: number) => Omit<SetSuggestion, 'setNumber'>,
): SetSuggestion[] {
  return Array.from({ length: count }, (_, index) => ({ setNumber: index + 1, ...build(index) }));
}

/**
 * Calcula las sugerencias para todos los ejercicios de un día.
 * `previousSetsByExercise` agrupa las series de la última sesión de ese día por exerciseId.
 */
export function calculateWorkoutProgression(
  routineExercises: readonly Prescription[],
  previousSetsByExercise: ReadonlyMap<UUID, readonly PerformedSet[]>,
  options?: ProgressionOptions,
): ProgressionSuggestion[] {
  return routineExercises.map((re) =>
    calculateProgression(re, previousSetsByExercise.get(re.exerciseId) ?? [], options),
  );
}

// ---------------------------------------------------------------------------
// Orden dentro de la sesión
// ---------------------------------------------------------------------------

/** Un ejercicio de una sesión: su lugar en la rutina y cuándo completó su primera serie. */
export interface SessionExerciseOrder {
  exerciseId: UUID;
  /** Posición del ejercicio en el día de rutina (null: no está en la rutina). */
  plannedPosition: number | null;
  /** completed_at de su primera serie completada (null: no completó ninguna). */
  firstCompletedAt: string | null;
}

/**
 * ¿El ejercicio se hizo antes o después de su lugar en la rutina? Se compara su orden
 * entre los ejercicios de la rutina que se hicieron (por la primera serie completada) con el
 * orden planificado. Un reemplazo ocupa el lugar del ejercicio que reemplazó.
 */
export function getPositionShift(exerciseId: UUID, session: readonly SessionExerciseOrder[]): PositionShift {
  const done = session.filter(
    (e): e is SessionExerciseOrder & { plannedPosition: number; firstCompletedAt: string } =>
      e.plannedPosition !== null && e.firstCompletedAt !== null,
  );
  const planned = [...done].sort((a, b) => a.plannedPosition - b.plannedPosition);
  const performed = [...done].sort((a, b) => a.firstCompletedAt.localeCompare(b.firstCompletedAt));
  const plannedRank = planned.findIndex((e) => e.exerciseId === exerciseId);
  const performedRank = performed.findIndex((e) => e.exerciseId === exerciseId);
  if (plannedRank === -1 || plannedRank === performedRank) return null;
  return performedRank < plannedRank ? 'earlier' : 'later';
}

/**
 * Serie por serie, la mejor de dos sesiones (por 1RM estimado). Sirve para que una sesión
 * hecha con fatiga extra no baje las metas: se toma como referencia lo mejor reciente.
 */
export function bestSetsOf(latest: readonly PerformedSet[], previous: readonly PerformedSet[]): PerformedSet[] {
  const a = getProgressionSets(latest);
  const b = getProgressionSets(previous);
  const strength = (set: PerformedSet | undefined) => (set ? estimateOneRepMax(set.weightKg, set.reps) : -1);
  return Array.from({ length: Math.max(a.length, b.length) }, (_, index) => {
    const best = strength(a[index]) >= strength(b[index]) ? a[index] : b[index];
    return { ...(best as PerformedSet), setNumber: index + 1 };
  });
}

export interface ExerciseProgressionHistory {
  /** Series de la última sesión en que se hizo el ejercicio. */
  sets: readonly PerformedSet[];
  positionShift: PositionShift;
  /** Series de la sesión anterior a esa (solo hace falta si positionShift es 'later'). */
  previousSets?: readonly PerformedSet[];
}

/**
 * Progresión que tiene en cuenta en qué lugar de la sesión se hizo el ejercicio la última vez.
 * La próxima sesión vuelve al orden de la rutina, así que:
 * - Si se hizo ANTES de lo habitual (más descansado), el rendimiento está inflado: progresión
 *   prudente, sin salto doble y de a +1 rep.
 * - Si se hizo DESPUÉS (más cansado), no cuenta como retroceso: cada serie toma como referencia
 *   la mejor entre esa sesión y la anterior.
 */
export function calculatePositionAwareProgression(
  prescription: Prescription,
  history: ExerciseProgressionHistory,
  options: ProgressionOptions = {},
): ProgressionSuggestion {
  if (history.positionShift === 'earlier') {
    const suggestion = calculateProgression(prescription, history.sets, {
      ...options,
      allowDoubleJump: false,
      bigGapThreshold: Number.POSITIVE_INFINITY,
    });
    return suggestion.action === 'start'
      ? suggestion
      : { ...suggestion, note: 'La última vez lo hiciste antes de lo habitual: progresión prudente.' };
  }
  if (history.positionShift === 'later') {
    const suggestion = calculateProgression(prescription, bestSetsOf(history.sets, history.previousSets ?? []), options);
    return suggestion.action === 'start'
      ? suggestion
      : { ...suggestion, note: 'La última vez lo hiciste más tarde de lo habitual: no se toma como retroceso.' };
  }
  return calculateProgression(prescription, history.sets, options);
}
