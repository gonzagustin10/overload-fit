import type { ISODateString, UUID } from '../types/types';
import { computePersonalRecords, findNewRecords, type RecordKind, type RecordSet } from './personalRecords';

export interface SessionRecord {
  kind: RecordKind;
  weightKg: number;
  reps: number;
}

/**
 * Récords que batió una sesión en un ejercicio: compara sus series contra todo lo anterior
 * (sesiones que empezaron antes). Sin historial previo no hay récord, igual que en vivo.
 *
 * @param allSets todas las series efectivas del ejercicio (incluida esta sesión).
 */
export function sessionRecordsForExercise(
  allSets: readonly RecordSet[],
  workoutLogId: UUID,
  startedAt: ISODateString,
): SessionRecord[] {
  const previous = allSets.filter((s) => s.workoutLogId !== workoutLogId && s.startedAt < startedAt);
  const current = allSets.filter((s) => s.workoutLogId === workoutLogId);
  if (previous.length === 0 || current.length === 0) return [];

  const reference = computePersonalRecords(previous);
  const best = new Map<RecordKind, SessionRecord>();
  for (const set of current) {
    for (const kind of findNewRecords(reference, set)) {
      const found = best.get(kind);
      const better =
        !found ||
        (kind === 'reps' ? set.reps > found.reps : kind === 'weight' ? set.weightKg > found.weightKg : set.weightKg * set.reps > found.weightKg * found.reps);
      if (better) best.set(kind, { kind, weightKg: set.weightKg, reps: set.reps });
    }
  }
  return [...best.values()];
}

/** Récords de una sesión por ejercicio (`historyByExercise` incluye las series de la propia sesión). */
export function sessionRecords(
  historyByExercise: Readonly<Record<UUID, readonly RecordSet[]>>,
  workout: { id: UUID; startedAt: ISODateString; exercises: readonly { exercise: { id: UUID } }[] },
): Map<UUID, SessionRecord[]> {
  const result = new Map<UUID, SessionRecord[]>();
  for (const { exercise } of workout.exercises) {
    const history = historyByExercise[exercise.id];
    if (!history) continue;
    const records = sessionRecordsForExercise(history, workout.id, workout.startedAt);
    if (records.length > 0) result.set(exercise.id, records);
  }
  return result;
}

/** Cantidad de ejercicios en los que la sesión batió algún récord. */
export const countRecordExercises = (records: ReadonlyMap<UUID, readonly SessionRecord[]>): number => records.size;
