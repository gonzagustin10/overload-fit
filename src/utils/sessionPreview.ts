import type { MuscleGroup } from '../types/types';

/** Tiempo promedio de ejecución de una serie (sin contar el descanso). */
const SECONDS_PER_SET = 45;

interface PreviewExercise {
  exercise: { muscleGroup: MuscleGroup; secondaryMuscleGroups: readonly MuscleGroup[] };
  targetSets: number;
  restSeconds: number;
  supersetGroup?: number | null;
}

/**
 * Duración estimada: cada serie ~45 s más su descanso. En una superserie solo descansa el
 * último ejercicio del grupo, y después de la última serie de cada ejercicio no se descansa.
 */
export function estimateSessionMinutes(exercises: readonly PreviewExercise[], extraMinutes = 0): number {
  let seconds = 0;
  exercises.forEach((e, i) => {
    const group = e.supersetGroup ?? null;
    const restsAfterSets = group === null || (exercises[i + 1]?.supersetGroup ?? null) !== group;
    seconds += e.targetSets * SECONDS_PER_SET;
    if (restsAfterSets) seconds += Math.max(0, e.targetSets - 1) * e.restSeconds;
  });
  return Math.max(1, Math.round(seconds / 60 + extraMinutes));
}

export interface MuscleShare {
  muscle: MuscleGroup;
  /** Series efectivas: 1 por serie como músculo principal, 0,5 como secundario. */
  sets: number;
}

/** Series por grupo muscular, de mayor a menor. */
export function muscleDistribution(exercises: readonly PreviewExercise[]): MuscleShare[] {
  const totals = new Map<MuscleGroup, number>();
  const add = (muscle: MuscleGroup, sets: number) => totals.set(muscle, (totals.get(muscle) ?? 0) + sets);
  for (const e of exercises) {
    add(e.exercise.muscleGroup, e.targetSets);
    for (const secondary of e.exercise.secondaryMuscleGroups) {
      if (secondary !== e.exercise.muscleGroup) add(secondary, e.targetSets / 2);
    }
  }
  return [...totals.entries()]
    .map(([muscle, sets]) => ({ muscle, sets }))
    .sort((a, b) => b.sets - a.sets || a.muscle.localeCompare(b.muscle));
}
