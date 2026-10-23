import type { NewSetLogDraft, NewWorkoutDraft, UUID } from '../../types/types';
import type { ImportedWorkout } from './types';

export interface WorkoutDrafts {
  workout: NewWorkoutDraft;
  sets: NewSetLogDraft[];
  /** Series que no se importan porque su ejercicio se omitió. */
  skippedSets: number;
}

/**
 * Convierte una sesión del archivo en una sesión de la app. `resolve` da el ejercicio de la app
 * para cada nombre del archivo (null → ese ejercicio se omite). Devuelve null si no queda ninguna serie.
 *
 * Todas las series se guardan como completadas: el archivo solo trae lo que se hizo. Cada una lleva
 * una hora repartida a lo largo de la sesión, en el orden del archivo, para que el orden en que se
 * hicieron los ejercicios se conserve (la progresión lo tiene en cuenta).
 */
export function buildWorkoutDrafts(workout: ImportedWorkout, resolve: (name: string) => UUID | null): WorkoutDrafts | null {
  const startedMs = Date.parse(workout.startedAt);
  const finishedMs = Math.max(startedMs, Date.parse(workout.finishedAt));

  // Un ejercicio que se repite en la sesión comparte numeración de series.
  const nextNumber = new Map<UUID, number>();
  const picked: { exerciseId: UUID; set: ImportedWorkout['exercises'][number]['sets'][number] }[] = [];
  let skippedSets = 0;

  for (const exercise of workout.exercises) {
    const exerciseId = resolve(exercise.name);
    if (!exerciseId) {
      skippedSets += exercise.sets.length;
      continue;
    }
    for (const set of exercise.sets) picked.push({ exerciseId, set });
  }
  if (picked.length === 0) return null;

  const step = Math.max(1000, Math.floor((finishedMs - startedMs) / (picked.length + 1)));
  const sets: NewSetLogDraft[] = picked.map(({ exerciseId, set }, index) => {
    const setNumber = (nextNumber.get(exerciseId) ?? 0) + 1;
    nextNumber.set(exerciseId, setNumber);
    return {
      exerciseId,
      setNumber,
      weightKg: set.weightKg,
      reps: set.reps,
      isCompleted: true,
      setType: set.setType,
      rpe: set.rpe,
      completedAt: new Date(startedMs + (index + 1) * step).toISOString(),
    };
  });

  return {
    workout: {
      splitDayId: null,
      splitDayName: workout.title.trim().slice(0, 60) || 'Entrenamiento',
      startedAt: workout.startedAt,
      // Si la sesión del archivo es más corta que sus series, el fin se extiende hasta la última.
      finishedAt: new Date(Math.max(finishedMs, Date.parse(sets[sets.length - 1]?.completedAt ?? workout.finishedAt))).toISOString(),
      notes: workout.notes,
    },
    sets,
    skippedSets,
  };
}
