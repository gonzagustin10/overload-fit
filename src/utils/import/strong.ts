import type { SetType, WeightUnit } from '../../types/types';
import { parseDurationSeconds, parseImportedDate } from './dates';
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

/** Strong exporta con las columnas "exercise name" y "set order". */
export const isStrongExport = (headers: readonly string[]): boolean =>
  headers.includes('exercise name') && headers.includes('set order');

/** "Weight (kg)" → 'kg' · "Weight (lb)" → 'lb' · "Weight" → null (el archivo no lo dice). */
export function strongWeightUnit(headers: readonly string[]): WeightUnit | null {
  const header = headers.find((h) => h.startsWith('weight'));
  if (!header) return null;
  if (/\(\s*kgs?\s*\)/.test(header)) return 'kg';
  if (/\(\s*(lbs?|pounds?)\s*\)/.test(header)) return 'lb';
  return null;
}

const SET_ORDER_TYPES: Readonly<Record<string, SetType>> = { w: 'warmup', f: 'failure', d: 'drop' };

/** La duración de la sesión: "Duration (sec)" en segundos, o "Duration" como "1h 5m". */
function durationSeconds(row: Record_, headers: readonly string[]): number | null {
  const header = headers.find((h) => h.startsWith('duration'));
  if (!header) return null;
  const value = row[header] ?? '';
  const number = parseNumber(value);
  if (number !== null) return /sec/.test(header) ? number : number * 60;
  return parseDurationSeconds(value);
}

/** Lee el CSV de Strong: una fila por serie, agrupadas en sesiones por (fecha, nombre). */
export function parseStrong(
  records: readonly Record_[],
  headers: readonly string[],
  fileUnit: WeightUnit | null,
  fallbackUnit: WeightUnit,
): ParsedExport {
  const unit = fileUnit ?? fallbackUnit;
  const weightHeader = headers.find((h) => h.startsWith('weight')) ?? 'weight';
  const warnings = emptyWarnings();
  const sessions = new Map<string, { workout: ImportedWorkout; seconds: number | null; exercises: Map<string, ImportedExercise> }>();

  for (const row of records) {
    const startedAt = parseImportedDate(row['date'] ?? '');
    if (!startedAt) {
      warnings.unreadableRows += 1;
      continue;
    }
    const key = `${row['date']}|${row['workout name']}`;
    let session = sessions.get(key);
    if (!session) {
      session = {
        workout: {
          title: row['workout name'] || 'Entrenamiento',
          startedAt: startedAt.toISOString(),
          finishedAt: startedAt.toISOString(), // se completa abajo con la duración
          notes: row['workout notes'] || null,
          exercises: [],
        },
        seconds: durationSeconds(row, headers),
        exercises: new Map(),
      };
      sessions.set(key, session);
    }

    // Las filas "Rest Timer" y cualquier orden que no sea número, W, F o D no son series.
    const order = (row['set order'] ?? '').trim().toLowerCase();
    const isNumber = /^\d+$/.test(order);
    if (!isNumber && !(order in SET_ORDER_TYPES)) continue;
    const name = row['exercise name'] ?? '';
    if (name === '') continue;

    const raw = parseNumber(row[weightHeader]) ?? 0;
    const weightKg = unit === 'lb' ? lbToKg(raw) : Math.round(raw * 100) / 100;
    let reps = parseNumber(row['reps']);
    const seconds = parseNumber(row['seconds']);
    const distance = parseNumber(row['distance (meters)']) ?? parseNumber(row['distance']);

    if ((reps === null || reps === 0) && seconds !== null && seconds > 0 && !(distance !== null && distance > 0)) reps = seconds;
    if ((reps === null || reps === 0) && distance !== null && distance > 0) {
      warnings.distanceOnlySets += 1;
      continue;
    }
    if (reps === null || (reps === 0 && weightKg === 0)) continue;
    reps = Math.round(reps);
    if (reps < 0 || reps > MAX_IMPORT_REPS || weightKg < 0 || weightKg > MAX_IMPORT_WEIGHT_KG) {
      warnings.invalidSets += 1;
      continue;
    }

    const set: ImportedSet = {
      setType: isNumber ? 'normal' : (SET_ORDER_TYPES[order] ?? 'normal'),
      weightKg,
      reps,
      rpe: validRpe(parseNumber(row['rpe'])),
    };
    let exercise = session.exercises.get(name);
    if (!exercise) {
      exercise = { name, sets: [] };
      session.exercises.set(name, exercise);
      session.workout.exercises.push(exercise);
    }
    exercise.sets.push(set);
  }

  const workouts = [...sessions.values()]
    .filter((s) => s.workout.exercises.length > 0)
    .map(({ workout, seconds }) => {
      // Sin duración en el archivo se asume una hora.
      const end = new Date(Date.parse(workout.startedAt) + (seconds && seconds > 0 ? seconds : 3600) * 1000);
      return { ...workout, finishedAt: end.toISOString() };
    });

  return { source: 'strong', workouts, warnings, weightUnitAsked: fileUnit === null };
}
