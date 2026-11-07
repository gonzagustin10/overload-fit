import type { ISODateString } from '../../types/types';
import type { ImportedWorkout } from './types';

export interface PreviewRow {
  date: ISODateString;
  exercise: string;
  weightKg: number;
  reps: number;
}

/** Primeras `limit` series reales del archivo (en orden de lectura), con su fecha y ejercicio. */
export function buildPreviewRows(workouts: readonly ImportedWorkout[], limit: number): PreviewRow[] {
  const rows: PreviewRow[] = [];
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      for (const set of exercise.sets) {
        if (rows.length >= limit) return rows;
        rows.push({ date: workout.startedAt, exercise: exercise.name, weightKg: set.weightKg, reps: set.reps });
      }
    }
  }
  return rows;
}
