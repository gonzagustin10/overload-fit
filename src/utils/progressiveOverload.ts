import type {
  Equipment,
  ProgressionSuggestion,
  RoutineExercise,
  SetLog,
  SetSuggestion,
  UUID,
} from '../types/types';

/**
 * Doble progresión:
 * 1. Se trabaja dentro de un rango de reps (ej. 6-8) con un peso fijo.
 * 2. Cuando TODAS las series objetivo llegan al tope del rango, se sube el peso
 *    y se vuelve al piso del rango.
 * 3. Si no, se mantiene el peso y se intenta sumar +1/+2 reps por serie.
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
}

type Prescription = Pick<
  RoutineExercise,
  'exerciseId' | 'targetSets' | 'repRangeMin' | 'repRangeMax' | 'weightIncrementKg'
>;

type PerformedSet = Pick<SetLog, 'setNumber' | 'weightKg' | 'reps' | 'isCompleted' | 'isWarmup'>;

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
 * Peso de trabajo = el mayor peso usado en series efectivas.
 * Las series con menos peso (back-off / drop sets) no definen la progresión.
 */
export function getWorkingWeight(workingSets: readonly PerformedSet[]): number | null {
  if (workingSets.length === 0) return null;
  return Math.max(...workingSets.map((s) => s.weightKg));
}

/** Reps a sumar en una serie que todavía no llegó al tope. */
function repStep(previousReps: number, repRangeMax: number, bigGapThreshold: number): number {
  return repRangeMax - previousReps >= bigGapThreshold ? 2 : 1;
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

  const workingSets = getWorkingSets(previousSets);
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

  const topWeightSets = workingSets.filter((s) => s.weightKg === workingWeight);
  const reachedTopOfRange =
    topWeightSets.length >= targetSets &&
    topWeightSets.slice(0, targetSets).every((s) => s.reps >= repRangeMax);

  if (reachedTopOfRange) {
    const newWeight = roundKg(workingWeight + increment);
    return {
      exerciseId,
      action: 'increase_weight',
      previousWeightKg: workingWeight,
      suggestedWeightKg: newWeight,
      sets: buildSets(targetSets, () => ({ weightKg: newWeight, targetReps: repRangeMin })),
      message: `¡Tope alcanzado! Subí a ${newWeight} kg (+${increment}) y apuntá a ${repRangeMin} reps.`,
    };
  }

  // Mantener peso y sumar reps serie por serie.
  const sets = buildSets(targetSets, (index) => {
    // Si en la sesión anterior se hicieron menos series que las objetivo,
    // la serie faltante toma como referencia la última realizada.
    const reference = topWeightSets[index] ?? topWeightSets[topWeightSets.length - 1];
    const previousReps = reference?.reps ?? repRangeMin;
    const target =
      previousReps >= repRangeMax
        ? repRangeMax
        : previousReps + repStep(previousReps, repRangeMax, bigGapThreshold);
    return { weightKg: workingWeight, targetReps: clamp(target, repRangeMin, repRangeMax) };
  });

  return {
    exerciseId,
    action: 'increase_reps',
    previousWeightKg: workingWeight,
    suggestedWeightKg: workingWeight,
    sets,
    message: `Mantené ${workingWeight} kg e intentá sumar reps: ${sets
      .map((s) => s.targetReps)
      .join(' / ')}.`,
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
