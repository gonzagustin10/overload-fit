import { getStartingLoadCoefficient } from '../data/startingLoadCoefficients';
import type { Equipment, Exercise, MuscleGroup, Sex, UUID, WeightUnit } from '../types/types';
import { getWeightIncrementKg } from './progressiveOverload';
import { defaultIncrementForUnit } from './units';

/**
 * Rangos de fuerza por ejercicio.
 *
 * Se compara tu 1RM estimado (Epley) con el que se espera, según tu peso corporal y tu sexo, de
 * alguien con nivel intermedio en ese ejercicio: el coeficiente `intermediate` de la tabla del
 * peso inicial (src/data/startingLoadCoefficients.ts). El cociente "tu 1RM / ese valor" es el
 * puntaje, y los rangos son tramos de ese puntaje.
 *
 * Son estimaciones propias: NO se compara con otros usuarios, así que no hay "estás en el top X %".
 */

export interface RankTier {
  key: 'iron' | 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'elite';
  label: string;
  /** Puntaje mínimo para entrar en el rango (1 = nivel intermedio). */
  from: number;
  /** Color del ícono del rango (nunca es lo único que lo distingue: siempre va con el nombre). */
  color: string;
}

export const RANK_TIERS: readonly RankTier[] = [
  { key: 'iron', label: 'Hierro', from: 0, color: '#8A8F98' },
  { key: 'bronze', label: 'Bronce', from: 0.45, color: '#B8733A' },
  { key: 'silver', label: 'Plata', from: 0.7, color: '#A9B4C2' },
  { key: 'gold', label: 'Oro', from: 1.0, color: '#E0A800' },
  { key: 'platinum', label: 'Platino', from: 1.3, color: '#2BB3A6' },
  { key: 'diamond', label: 'Diamante', from: 1.65, color: '#3F8CFF' },
  { key: 'elite', label: 'Élite', from: 2.0, color: '#9B5CF6' },
];

/** El rango (índice en RANK_TIERS) que le corresponde a un puntaje. */
export function tierIndexForScore(score: number): number {
  let index = 0;
  RANK_TIERS.forEach((tier, i) => {
    if (score >= tier.from) index = i;
  });
  return index;
}

/** Tu mejor levantamiento de un ejercicio: la serie con mayor 1RM estimado. */
export interface BestLift {
  weightKg: number;
  reps: number;
  oneRepMaxKg: number;
}

export interface RankInput {
  exerciseId: UUID;
  best: BestLift;
  bodyWeightKg: number;
  sex: Sex;
  /** Paso de carga del ejercicio, para redondear la serie objetivo hacia arriba. */
  incrementKg: number;
}

export interface NextRank {
  tierIndex: number;
  /** 1RM estimado que hace falta para llegar. */
  requiredOneRepMaxKg: number;
  /** Una serie concreta que alcanza: las mismas repeticiones de tu mejor serie, con más peso. */
  targetSet: { weightKg: number; reps: number };
}

export interface ExerciseRank {
  exerciseId: UUID;
  tierIndex: number;
  /** Tu 1RM sobre el esperado para un nivel intermedio (1 = intermedio). */
  score: number;
  /** Tu 1RM como múltiplo de tu peso corporal. */
  bodyWeightRatio: number;
  oneRepMaxKg: number;
  /** Avance dentro del rango actual hacia el siguiente, de 0 a 1 (1 en el último rango). */
  progress: number;
  next: NextRank | null;
}

/** El paso de carga con el que se redondea la serie objetivo: el mismo que usa la progresión, en la unidad del usuario. */
export const rankIncrementKg = (equipment: Equipment, unit: WeightUnit): number =>
  defaultIncrementForUnit(getWeightIncrementKg(equipment), unit);

/** Con muchas repeticiones Epley pierde precisión: la serie objetivo se arma con pocas. */
const MAX_TARGET_REPS = 12;

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** El peso con el que `reps` repeticiones dan al menos `oneRepMaxKg` de 1RM, redondeado hacia arriba al paso de carga. */
export function targetSetFor(oneRepMaxKg: number, reps: number, incrementKg: number): { weightKg: number; reps: number } {
  const targetReps = Math.min(Math.max(reps, 1), MAX_TARGET_REPS);
  const exact = targetReps === 1 ? oneRepMaxKg : oneRepMaxKg / (1 + targetReps / 30);
  const steps = Math.ceil(exact / incrementKg - 1e-9);
  return { weightKg: round2(steps * incrementKg), reps: targetReps };
}

/**
 * El rango de un ejercicio. null si no se puede rankear: ejercicios con peso corporal, propios o
 * sin coeficiente, o sin un levantamiento con peso.
 */
export function computeRank(input: RankInput): ExerciseRank | null {
  const coefficient = getStartingLoadCoefficient(input.exerciseId);
  const { best } = input;
  if (!coefficient || input.bodyWeightKg <= 0 || best.oneRepMaxKg <= 0) return null;

  const expectedKg = coefficient[input.sex].intermediate * input.bodyWeightKg;
  const score = best.oneRepMaxKg / expectedKg;
  const tierIndex = tierIndexForScore(score);

  const nextTier = RANK_TIERS[tierIndex + 1];
  const current = RANK_TIERS[tierIndex];
  const next: NextRank | null = nextTier
    ? (() => {
        const requiredOneRepMaxKg = round2(nextTier.from * expectedKg);
        return {
          tierIndex: tierIndex + 1,
          requiredOneRepMaxKg,
          targetSet: targetSetFor(requiredOneRepMaxKg, best.reps, input.incrementKg),
        };
      })()
    : null;

  return {
    exerciseId: input.exerciseId,
    tierIndex,
    score,
    bodyWeightRatio: best.oneRepMaxKg / input.bodyWeightKg,
    oneRepMaxKg: best.oneRepMaxKg,
    progress: nextTier && current ? Math.min(1, Math.max(0, (score - current.from) / (nextTier.from - current.from))) : 1,
    next,
  };
}

export interface MuscleRank {
  muscleGroup: MuscleGroup;
  /** El mejor puntaje entre los ejercicios de ese músculo. */
  score: number;
  tierIndex: number;
  /** El ejercicio que define el rango del músculo. */
  exerciseId: UUID;
  rankedExercises: number;
}

/** Un rango por músculo: el de su mejor ejercicio. De mayor a menor puntaje. */
export function muscleRanks(ranks: readonly ExerciseRank[], exercises: ReadonlyMap<UUID, Pick<Exercise, 'muscleGroup'>>): MuscleRank[] {
  const byMuscle = new Map<MuscleGroup, { best: ExerciseRank; count: number }>();
  for (const rank of ranks) {
    const muscleGroup = exercises.get(rank.exerciseId)?.muscleGroup;
    if (!muscleGroup) continue;
    const entry = byMuscle.get(muscleGroup);
    if (!entry) byMuscle.set(muscleGroup, { best: rank, count: 1 });
    else {
      entry.count += 1;
      if (rank.score > entry.best.score) entry.best = rank;
    }
  }
  return [...byMuscle.entries()]
    .map(([muscleGroup, { best, count }]) => ({
      muscleGroup,
      score: best.score,
      tierIndex: best.tierIndex,
      exerciseId: best.exerciseId,
      rankedExercises: count,
    }))
    .sort((a, b) => b.score - a.score || a.muscleGroup.localeCompare(b.muscleGroup));
}

export interface GlobalRank {
  score: number;
  tierIndex: number;
  /** En cuántos músculos se basa. */
  muscleCount: number;
}

/** El rango general: el promedio de los puntajes de los músculos con datos. null si no hay ninguno. */
export function globalRank(muscles: readonly MuscleRank[]): GlobalRank | null {
  if (muscles.length === 0) return null;
  const score = muscles.reduce((sum, m) => sum + m.score, 0) / muscles.length;
  return { score, tierIndex: tierIndexForScore(score), muscleCount: muscles.length };
}

export interface RankChange {
  exerciseId: UUID;
  /** null: antes no tenía rango en este ejercicio. */
  fromTierIndex: number | null;
  toTierIndex: number;
}

/**
 * Qué ejercicios subieron de rango con una sesión. `before` y `after` son el mejor levantamiento de
 * cada ejercicio antes y después de la sesión.
 */
export function rankChanges(
  before: ReadonlyMap<UUID, BestLift>,
  after: ReadonlyMap<UUID, BestLift>,
  context: { bodyWeightKg: number; sex: Sex; incrementKg: (exerciseId: UUID) => number },
): RankChange[] {
  const changes: RankChange[] = [];
  for (const [exerciseId, best] of after) {
    const input = { exerciseId, bodyWeightKg: context.bodyWeightKg, sex: context.sex, incrementKg: context.incrementKg(exerciseId) };
    const now = computeRank({ ...input, best });
    if (!now) continue;
    const previousBest = before.get(exerciseId);
    const previous = previousBest ? computeRank({ ...input, best: previousBest }) : null;
    if (!previous || now.tierIndex > previous.tierIndex) {
      changes.push({ exerciseId, fromTierIndex: previous?.tierIndex ?? null, toTierIndex: now.tierIndex });
    }
  }
  return changes.sort((a, b) => b.toTierIndex - a.toTierIndex);
}
