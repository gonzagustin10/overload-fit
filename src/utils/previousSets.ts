import type { WeightUnit } from '../types/types';
import { formatWeight } from './format';
import type { RecordSet } from './personalRecords';
import { toDisplayWeight } from './units';

export interface PreviousSet {
  weightKg: number;
  reps: number;
}

/**
 * Series efectivas de la última sesión terminada de un ejercicio, ordenadas por número de serie.
 * El historial ya viene sin calentamiento ni la sesión en curso (ver `getRecordSets`).
 */
export function lastSessionSets(history: readonly RecordSet[] | undefined): PreviousSet[] {
  if (!history || history.length === 0) return [];
  let latest = history[0]!;
  for (const set of history) if (set.startedAt > latest.startedAt) latest = set;
  return history
    .filter((s) => s.workoutLogId === latest.workoutLogId && s.isCompleted && !s.isWarmup)
    .sort((a, b) => a.setNumber - b.setNumber)
    .map((s) => ({ weightKg: s.weightKg, reps: s.reps }));
}

/**
 * Texto de la columna "Anterior" para la serie de trabajo número `workingNumber` (1-based).
 * Las de calentamiento (`workingNumber` 0) y las que no existieron antes muestran "—".
 */
export function formatPreviousSet(previous: readonly PreviousSet[], workingNumber: number, unit: WeightUnit): string {
  const set = workingNumber > 0 ? previous[workingNumber - 1] : undefined;
  if (!set) return '—';
  return `${formatWeight(toDisplayWeight(set.weightKg, unit))}×${set.reps}`;
}
