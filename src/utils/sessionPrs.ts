import type { Exercise, UUID, WorkoutWithSets } from '../types/types';
import { describeGrip, filterByGrip, gripKey } from './grip';
import { computePersonalRecords, findNewRecords, type RecordKind, type RecordSet } from './personalRecords';

export interface SessionPr {
  exerciseName: string;
  kinds: RecordKind[];
}

/**
 * Récords personales batidos en la sesión recién terminada, por ejercicio.
 * Cada serie se compara contra el historial más las series anteriores de la misma sesión,
 * igual que la celebración en vivo, y solo con series del mismo agarre. Sin historial previo con ese
 * agarre no hay récord (primera vez). Si el ejercicio se hizo con agarre, el nombre lo indica.
 */
export function sessionPrs(
  history: Readonly<Record<UUID, readonly RecordSet[]>>,
  saved: Pick<WorkoutWithSets, 'id' | 'startedAt' | 'sets'>,
  exercises: ReadonlyMap<UUID, Pick<Exercise, 'name'>>,
): SessionPr[] {
  const byExercise = new Map<string, { exerciseId: UUID; sets: RecordSet[] }>();
  for (const set of saved.sets) {
    if (!set.isCompleted || set.isWarmup) continue;
    // Un mismo ejercicio con dos agarres distintos se evalúa por separado.
    const key = `${set.exerciseId}#${gripKey(set)}`;
    const entry = byExercise.get(key) ?? { exerciseId: set.exerciseId, sets: [] };
    entry.sets.push({ ...set, workoutLogId: saved.id, startedAt: saved.startedAt });
    byExercise.set(key, entry);
  }

  const result: SessionPr[] = [];
  for (const { exerciseId, sets } of byExercise.values()) {
    const previous = filterByGrip(history[exerciseId] ?? [], sets[0]);
    if (previous.length === 0) continue;
    const ordered = [...sets].sort((a, b) => a.setNumber - b.setNumber);
    const kinds = new Set<RecordKind>();
    ordered.forEach((set, index) => {
      const reference = computePersonalRecords([...previous, ...ordered.slice(0, index)]);
      for (const kind of findNewRecords(reference, set)) kinds.add(kind);
    });
    if (kinds.size === 0) continue;
    const name = exercises.get(exerciseId)?.name ?? 'Ejercicio';
    const grip = describeGrip(sets[0]);
    result.push({ exerciseName: grip ? `${name} (${grip})` : name, kinds: [...kinds] });
  }
  return result;
}
