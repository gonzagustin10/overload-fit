import type { ISODateString, UUID } from '../../types/types';
import type { ImportedWorkout } from './types';

export interface MappingRow {
  date: ISODateString;
  /** Nombre de la sesión en el archivo (ej. "Push A"). */
  workout: string;
  /** Series de ese ejercicio en esa sesión. */
  sets: number;
  /** Nombre del ejercicio tal cual viene en el archivo. */
  exercise: string;
  /** Nombre del ejercicio de la app con el que se empareja, o null si falta resolverlo. */
  mapped: string | null;
}

/**
 * Primeras `limit` filas "ejercicio del archivo → ejercicio de la app", una por ejercicio de cada sesión
 * (la vista previa y mapeo de la pantalla de importar).
 */
export function buildMappingRows(
  workouts: readonly ImportedWorkout[],
  matched: ReadonlyMap<string, UUID>,
  nameOf: (exerciseId: UUID) => string | undefined,
  limit: number,
): MappingRow[] {
  const rows: MappingRow[] = [];
  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      if (rows.length >= limit) return rows;
      const id = matched.get(exercise.name);
      rows.push({
        date: workout.startedAt,
        workout: workout.title,
        sets: exercise.sets.length,
        exercise: exercise.name,
        mapped: id ? (nameOf(id) ?? null) : null,
      });
    }
  }
  return rows;
}
