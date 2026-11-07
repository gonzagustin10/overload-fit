import { computePersonalRecords, findNewRecords, type RecordSet } from './personalRecords';

interface SessionSetLike {
  id: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  isCompleted: boolean;
  isWarmup: boolean;
}

/**
 * Ids de las series completadas de un ejercicio que baten un récord del historial (o de las
 * series previas de la misma sesión). Alimenta la insignia de trofeo de la fila de serie.
 * Sin historial no hay récord: la primera vez no cuenta (igual que `findNewRecords`).
 */
export function personalRecordSetIds(
  history: readonly RecordSet[] | undefined,
  sets: readonly SessionSetLike[],
  workout: { id: string; startedAt: string },
): Set<string> {
  const ids = new Set<string>();
  if (!history || history.length === 0) return ids;
  sets.forEach((set, index) => {
    if (!set.isCompleted || set.isWarmup) return;
    const earlier: RecordSet[] = sets
      .slice(0, index)
      .map((s) => ({ ...s, workoutLogId: workout.id, startedAt: workout.startedAt }));
    if (findNewRecords(computePersonalRecords([...history, ...earlier]), set).length > 0) ids.add(set.id);
  });
  return ids;
}
