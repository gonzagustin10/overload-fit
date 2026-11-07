import type { WeightUnit } from '../types/types';
import { formatWeight } from './format';

interface NextSetExercise {
  exercise: { id: string; name: string };
  sets: readonly { isCompleted: boolean; setType: string }[];
}

/**
 * "Siguiente" del descanso: la primera serie sin completar, empezando por el ejercicio que
 * disparó el descanso y siguiendo (con vuelta al principio) por los demás.
 * null si ya no queda ninguna.
 */
export function nextSetLabel(exercises: readonly NextSetExercise[], fromExerciseId: string | null): string | null {
  if (exercises.length === 0) return null;
  const start = Math.max(0, exercises.findIndex((e) => e.exercise.id === fromExerciseId));
  for (let offset = 0; offset < exercises.length; offset++) {
    const ex = exercises[(start + offset) % exercises.length]!;
    let working = 0;
    for (const set of ex.sets) {
      if (set.setType !== 'warmup') working += 1;
      if (set.isCompleted) continue;
      return set.setType === 'warmup' ? `${ex.exercise.name} · Calentamiento` : `${ex.exercise.name} · Serie ${working}`;
    }
  }
  return null;
}

interface NextSetDetailExercise {
  exercise: { id: string; name: string };
  sets: readonly { isCompleted: boolean; weightKg: number; reps: number }[];
}

/**
 * "Siguiente" del descanso con el formato de v0: `Ejercicio · 42.5 × 8` (peso en la unidad del
 * usuario). Misma búsqueda que `nextSetLabel`. null si ya no queda ninguna serie.
 */
export function nextSetDetail(
  exercises: readonly NextSetDetailExercise[],
  fromExerciseId: string | null,
  unit: WeightUnit = 'kg',
): string | null {
  if (exercises.length === 0) return null;
  const start = Math.max(0, exercises.findIndex((e) => e.exercise.id === fromExerciseId));
  for (let offset = 0; offset < exercises.length; offset++) {
    const ex = exercises[(start + offset) % exercises.length]!;
    const pending = ex.sets.find((s) => !s.isCompleted);
    if (pending) return `${ex.exercise.name} · ${formatWeight(pending.weightKg, unit)} × ${pending.reps}`;
  }
  return null;
}
