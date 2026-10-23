import type { Equipment, Exercise, ISODateString, UUID } from '../../types/types';
import { inferEquipment, type ExerciseMatcher } from './exerciseMatcher';
import type { ImportedWorkout, ImportSource, ParsedExport, ParseWarnings } from './types';

/** Una sesión del archivo que empieza a menos de esto de una ya registrada se considera la misma. */
export const DUPLICATE_WINDOW_MS = 5 * 60_000;

export interface UnmatchedExercise {
  name: string;
  setCount: number;
  workoutCount: number;
  suggestions: Exercise[];
  /** Lo que indica el nombre, para crearlo como ejercicio propio. */
  equipment: Equipment;
}

export interface ImportAnalysis {
  source: ImportSource;
  weightUnitAsked: boolean;
  warnings: ParseWarnings;
  /** Solo las sesiones nuevas: las que ya estaban registradas quedan afuera. */
  workouts: ImportedWorkout[];
  /** Sesiones del archivo que ya estaban en el historial. */
  duplicateCount: number;
  totals: { workouts: number; exercises: number; sets: number; from: ISODateString | null; to: ISODateString | null };
  /** Nombre en el archivo → ejercicio de la app, para lo que se emparejó solo. */
  matched: ReadonlyMap<string, UUID>;
  /** Lo que hay que resolver a mano. */
  unmatched: UnmatchedExercise[];
}

/**
 * Prepara la vista previa: separa las sesiones que ya están, empareja los ejercicios y arma los
 * totales de lo que se va a importar.
 *
 * @param existingStartsMs inicio (epoch ms) de las sesiones que ya están en el historial.
 */
export function analyzeImport(
  parsed: ParsedExport,
  matcher: ExerciseMatcher,
  existingStartsMs: readonly number[],
): ImportAnalysis {
  const existing = [...existingStartsMs].sort((a, b) => a - b);
  const isDuplicate = (startedAt: ISODateString): boolean => {
    const time = Date.parse(startedAt);
    return existing.some((e) => Math.abs(e - time) < DUPLICATE_WINDOW_MS);
  };

  const workouts = parsed.workouts.filter((w) => !isDuplicate(w.startedAt));
  const matched = new Map<string, UUID>();
  const counts = new Map<string, { sets: number; workouts: number }>();
  let sets = 0;

  for (const workout of workouts) {
    for (const exercise of workout.exercises) {
      sets += exercise.sets.length;
      const count = counts.get(exercise.name) ?? { sets: 0, workouts: 0 };
      counts.set(exercise.name, { sets: count.sets + exercise.sets.length, workouts: count.workouts + 1 });
    }
  }

  const unmatched: UnmatchedExercise[] = [];
  for (const [name, count] of counts) {
    const found = matcher.match(name);
    if (found) matched.set(name, found);
    else {
      unmatched.push({
        name,
        setCount: count.sets,
        workoutCount: count.workouts,
        suggestions: matcher.suggest(name),
        equipment: inferEquipment(name),
      });
    }
  }
  // Primero lo que más pesa en el historial.
  unmatched.sort((a, b) => b.setCount - a.setCount || a.name.localeCompare(b.name));

  const dates = workouts.map((w) => w.startedAt).sort();
  return {
    source: parsed.source,
    weightUnitAsked: parsed.weightUnitAsked,
    warnings: parsed.warnings,
    workouts,
    duplicateCount: parsed.workouts.length - workouts.length,
    totals: {
      workouts: workouts.length,
      exercises: counts.size,
      sets,
      from: dates[0] ?? null,
      to: dates[dates.length - 1] ?? null,
    },
    matched,
    unmatched,
  };
}
