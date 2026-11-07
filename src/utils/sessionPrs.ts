import type { Exercise, UUID, WorkoutWithSets } from '../types/types';
import { computePersonalRecords, findNewRecords, type RecordKind, type RecordSet } from './personalRecords';

export interface SessionPr {
  exerciseName: string;
  kinds: RecordKind[];
}

/**
 * Récords personales batidos en la sesión recién terminada, por ejercicio.
 * Cada serie se compara contra el historial más las series anteriores de la misma sesión,
 * igual que la celebración en vivo. Sin historial previo no hay récord (primera vez).
 */
export function sessionPrs(
  history: Readonly<Record<UUID, readonly RecordSet[]>>,
  saved: Pick<WorkoutWithSets, 'id' | 'startedAt' | 'sets'>,
  exercises: ReadonlyMap<UUID, Pick<Exercise, 'name'>>,
): SessionPr[] {
  const byExercise = new Map<UUID, RecordSet[]>();
  for (const set of saved.sets) {
    if (!set.isCompleted || set.isWarmup) continue;
    const list = byExercise.get(set.exerciseId) ?? [];
    list.push({ ...set, workoutLogId: saved.id, startedAt: saved.startedAt });
    byExercise.set(set.exerciseId, list);
  }

  const result: SessionPr[] = [];
  for (const [exerciseId, sets] of byExercise) {
    const previous = history[exerciseId];
    if (!previous || previous.length === 0) continue;
    const ordered = [...sets].sort((a, b) => a.setNumber - b.setNumber);
    const kinds = new Set<RecordKind>();
    ordered.forEach((set, index) => {
      const reference = computePersonalRecords([...previous, ...ordered.slice(0, index)]);
      for (const kind of findNewRecords(reference, set)) kinds.add(kind);
    });
    if (kinds.size > 0) result.push({ exerciseName: exercises.get(exerciseId)?.name ?? 'Ejercicio', kinds: [...kinds] });
  }
  return result;
}
