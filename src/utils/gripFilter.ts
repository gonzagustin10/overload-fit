import type { ExerciseHistoryEntry, GripSelection } from '../types/types';
import { filterByGrip, gripKey } from './grip';
import type { RecordSet } from './personalRecords';
import { calculateSessionMetrics } from './workoutMetrics';

/** Filtro de la ficha del ejercicio: un agarre concreto o todos juntos. */
export type GripFilter = GripSelection | 'all';

/**
 * Agarres con los que se hizo el ejercicio, el de la sesión más reciente primero. Solo cuentan las
 * series completadas. `history` viene con la más reciente primero (ver `getHistoryByExercise`).
 */
export function distinctGrips(history: readonly Pick<ExerciseHistoryEntry, 'sets'>[]): GripSelection[] {
  const seen = new Map<string, GripSelection>();
  for (const entry of history) {
    for (const set of entry.sets) {
      if (!set.isCompleted) continue;
      const key = gripKey(set);
      if (!seen.has(key)) seen.set(key, { grip: set.grip ?? null, gripWidth: set.gripWidth ?? null });
    }
  }
  return [...seen.values()];
}

/**
 * Filtro inicial: con más de un agarre, el último que se usó (los récords y la evolución se miden
 * por agarre); con uno solo o ninguno, todo el historial.
 */
export function defaultGripFilter(grips: readonly GripSelection[]): GripFilter {
  return grips.length > 1 && grips[0] ? grips[0] : 'all';
}

/**
 * Historial y series de récords restringidos a un agarre, con las métricas de cada sesión
 * recalculadas. Las sesiones sin series completadas con ese agarre se descartan.
 */
export function applyGripFilter(
  history: readonly ExerciseHistoryEntry[],
  recordSets: readonly RecordSet[],
  filter: GripFilter,
): { history: ExerciseHistoryEntry[]; recordSets: RecordSet[] } {
  if (filter === 'all') return { history: [...history], recordSets: [...recordSets] };

  const filtered = history.flatMap((entry) => {
    const sets = filterByGrip(entry.sets, filter);
    if (!sets.some((s) => s.isCompleted)) return [];
    return [{ ...entry, sets, ...calculateSessionMetrics(sets) }];
  });
  return { history: filtered, recordSets: filterByGrip(recordSets, filter) };
}
