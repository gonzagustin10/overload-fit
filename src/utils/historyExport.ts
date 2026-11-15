import type { WeightUnit, WorkoutDetail } from '../types/types';
import { formatWeight } from './format';
import { GRIP_TYPE_LABELS, GRIP_WIDTH_LABELS } from './labels';

export const HISTORY_CSV_HEADER = [
  'Fecha',
  'Entrenamiento',
  'Ejercicio',
  'Serie',
  'Tipo',
  'Peso',
  'Unidad',
  'Reps',
  'RPE',
  'Agarre',
  'Ancho de agarre',
] as const;

/** Escapa un campo CSV: comillas si tiene coma, comillas, saltos de línea o punto y coma. */
export function escapeCsvField(value: string): string {
  return /[",;\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/**
 * CSV del historial: una fila por serie completada. El peso va en la unidad del usuario (la DB
 * guarda kg). Separador coma, líneas con \n; lo puede releer el importador de la app.
 */
export function buildHistoryCsv(workouts: readonly WorkoutDetail[], unit: WeightUnit): string {
  const lines: string[] = [HISTORY_CSV_HEADER.join(',')];
  for (const workout of workouts) {
    for (const group of workout.exercises) {
      for (const set of group.sets) {
        if (!set.isCompleted) continue;
        lines.push(
          [
            workout.startedAt,
            workout.splitDayName,
            group.exercise.name,
            String(set.setNumber),
            set.setType,
            formatWeight(set.weightKg, unit),
            unit,
            String(set.reps),
            set.rpe === null ? '' : String(set.rpe),
            set.grip ? GRIP_TYPE_LABELS[set.grip] : '',
            set.gripWidth ? GRIP_WIDTH_LABELS[set.gripWidth] : '',
          ]
            .map(escapeCsvField)
            .join(','),
        );
      }
    }
  }
  return lines.join('\n');
}
