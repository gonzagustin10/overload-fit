import type { Exercise, Sex, UUID, WeightUnit, WorkoutWithSets } from '../types/types';
import { computePersonalRecords, type RecordSet } from './personalRecords';
import { rankChanges, rankIncrementKg, type BestLift, type RankChange } from './rankings';

const bestLiftOf = (sets: readonly RecordSet[]): BestLift | null => {
  const best = computePersonalRecords(sets).bestOneRepMax;
  return best ? { weightKg: best.weightKg, reps: best.reps, oneRepMaxKg: best.oneRepMaxKg } : null;
};

/**
 * Qué ejercicios subieron de rango con la sesión recién terminada.
 *
 * @param history series efectivas anteriores por ejercicio (sin esta sesión). Un ejercicio que no
 *   está acá no se evalúa: sin su historial no se puede saber si realmente es la primera vez.
 */
export function sessionRankChanges(
  history: Readonly<Record<UUID, readonly RecordSet[]>>,
  saved: Pick<WorkoutWithSets, 'id' | 'startedAt' | 'sets'>,
  context: { sex: Sex; bodyWeightKg: number; unit: WeightUnit; exercises: ReadonlyMap<UUID, Pick<Exercise, 'equipment'>> },
): RankChange[] {
  const performed = new Map<UUID, RecordSet[]>();
  for (const set of saved.sets) {
    if (!set.isCompleted || set.isWarmup) continue;
    const list = performed.get(set.exerciseId) ?? [];
    list.push({ ...set, workoutLogId: saved.id, startedAt: saved.startedAt });
    performed.set(set.exerciseId, list);
  }

  const before = new Map<UUID, BestLift>();
  const after = new Map<UUID, BestLift>();
  for (const [exerciseId, sessionSets] of performed) {
    const previous = history[exerciseId];
    if (!previous) continue;
    const previousBest = bestLiftOf(previous);
    if (previousBest) before.set(exerciseId, previousBest);
    const best = bestLiftOf([...previous, ...sessionSets]);
    if (best) after.set(exerciseId, best);
  }

  return rankChanges(before, after, {
    bodyWeightKg: context.bodyWeightKg,
    sex: context.sex,
    incrementKg: (exerciseId) => rankIncrementKg(context.exercises.get(exerciseId)?.equipment ?? 'other', context.unit),
  });
}
