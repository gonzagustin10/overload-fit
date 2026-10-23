import type { SetType } from '../../types/types';
import { parseImportedDate } from './dates';
import {
  emptyWarnings,
  lbToKg,
  MAX_IMPORT_REPS,
  MAX_IMPORT_WEIGHT_KG,
  parseNumber,
  validRpe,
  type ImportedExercise,
  type ImportedSet,
  type ImportedWorkout,
  type ParsedExport,
} from './types';

type Record_ = Record<string, string>;

/** Hevy exporta con las columnas start_time y exercise_title. */
export const isHevyExport = (headers: readonly string[]): boolean =>
  headers.includes('exercise_title') && headers.includes('start_time');

const SET_TYPES: Readonly<Record<string, SetType>> = {
  normal: 'normal',
  warmup: 'warmup',
  failure: 'failure',
  dropset: 'drop',
  drop: 'drop',
};

/** Una fila → una serie, o la razón por la que no se importa. */
function toSet(row: Record_): ImportedSet | 'distance_only' | 'invalid' | 'empty' {
  const kg = parseNumber(row['weight_kg']);
  const lb = parseNumber(row['weight_lbs']);
  const weightKg = kg ?? (lb !== null ? lbToKg(lb) : 0);

  let reps = parseNumber(row['reps']);
  const seconds = parseNumber(row['duration_seconds']);
  const distance = parseNumber(row['distance_km']) ?? parseNumber(row['distance_miles']);

  // Ejercicios por tiempo (plancha): la app guarda los segundos en las repeticiones.
  if ((reps === null || reps === 0) && seconds !== null && seconds > 0 && !(distance !== null && distance > 0)) reps = seconds;
  if ((reps === null || reps === 0) && distance !== null && distance > 0) return 'distance_only';
  if (reps === null || (reps === 0 && weightKg === 0)) return 'empty';

  if (!Number.isInteger(reps)) reps = Math.round(reps);
  if (reps < 0 || reps > MAX_IMPORT_REPS || weightKg < 0 || weightKg > MAX_IMPORT_WEIGHT_KG) return 'invalid';

  return {
    setType: SET_TYPES[(row['set_type'] ?? '').toLowerCase()] ?? 'normal',
    weightKg,
    reps,
    rpe: validRpe(parseNumber(row['rpe'])),
  };
}

/** Lee el CSV de Hevy: una fila por serie, agrupadas en sesiones por (título, inicio, fin). */
export function parseHevy(records: readonly Record_[]): ParsedExport {
  const warnings = emptyWarnings();
  const workouts = new Map<string, { workout: ImportedWorkout; exercises: Map<string, ImportedExercise> }>();

  for (const row of records) {
    const startedAt = parseImportedDate(row['start_time'] ?? '');
    if (!startedAt) {
      warnings.unreadableRows += 1;
      continue;
    }
    const finishedAt = parseImportedDate(row['end_time'] ?? '');
    const key = `${row['title']}|${row['start_time']}|${row['end_time']}`;

    let entry = workouts.get(key);
    if (!entry) {
      const end = finishedAt && finishedAt >= startedAt ? finishedAt : new Date(startedAt.getTime() + 60 * 60_000);
      entry = {
        workout: {
          title: row['title'] || 'Entrenamiento',
          startedAt: startedAt.toISOString(),
          finishedAt: end.toISOString(),
          notes: row['description'] || null,
          exercises: [],
        },
        exercises: new Map(),
      };
      workouts.set(key, entry);
    }

    const name = row['exercise_title'] ?? '';
    if (name === '') continue;
    const set = toSet(row);
    if (set === 'distance_only') warnings.distanceOnlySets += 1;
    else if (set === 'invalid') warnings.invalidSets += 1;
    if (typeof set === 'string') continue;

    let exercise = entry.exercises.get(name);
    if (!exercise) {
      exercise = { name, sets: [] };
      entry.exercises.set(name, exercise);
      entry.workout.exercises.push(exercise);
    }
    exercise.sets.push(set);
  }

  return {
    source: 'hevy',
    workouts: [...workouts.values()].map((e) => e.workout).filter((w) => w.exercises.length > 0),
    warnings,
    weightUnitAsked: false,
  };
}
