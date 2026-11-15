import type { GripSelection } from '../types/types';
import { filterByGrip } from './grip';
import { computePersonalRecords, findNewRecords, type RecordSet } from './personalRecords';

interface SessionSetLike extends Partial<GripSelection> {
  id: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  isCompleted: boolean;
  isWarmup: boolean;
}

/**
 * Ids de las series completadas de un ejercicio que baten un récord del historial (o de las
 * series previas de la misma sesión) hecho con el mismo agarre. Alimenta la insignia de trofeo de
 * la fila de serie. Sin historial con ese agarre no hay récord: la primera vez no cuenta (igual que
 * `findNewRecords`).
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
    const sameGripHistory = filterByGrip(history, set);
    if (sameGripHistory.length === 0) return;
    const earlier: RecordSet[] = filterByGrip(sets.slice(0, index), set).map((s) => ({
      ...s,
      workoutLogId: workout.id,
      startedAt: workout.startedAt,
    }));
    if (findNewRecords(computePersonalRecords([...sameGripHistory, ...earlier]), set).length > 0) ids.add(set.id);
  });
  return ids;
}
