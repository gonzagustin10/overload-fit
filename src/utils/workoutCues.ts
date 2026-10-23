import type { SetType, WeightUnit } from '../types/types';
import { toDisplayWeight } from './units';

/** 90 → "1 minuto 30" · 60 → "1 minuto" · 45 → "45 segundos". */
export function spokenDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} segundos`;
  const minutesText = `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
  return rest === 0 ? minutesText : `${minutesText} ${rest}`;
}

export const restStartCue = (seconds: number): string => `Descanso de ${spokenDuration(seconds)}.`;

interface CueExercise {
  exercise: { name: string };
  sets: readonly { setNumber: number; weightKg: number; reps: number; isCompleted: boolean; setType: SetType }[];
}

/** Para que el lector diga "42 coma 5" y no "42 punto 5". */
const spokenNumber = (value: number): string => String(value).replace('.', ',');

/**
 * Lo que se dice al terminar el descanso: la próxima serie pendiente, en el orden de la sesión.
 * Ej.: "Fin del descanso. Siguiente: Jalón al pecho, serie 2, 50 kilos por 10."
 */
export function restEndCue(exercises: readonly CueExercise[], unit: WeightUnit): string {
  for (const exercise of exercises) {
    const next = exercise.sets.find((s) => !s.isCompleted);
    if (!next) continue;
    const kind = next.setType === 'warmup' ? 'calentamiento' : `serie ${next.setNumber}`;
    const load =
      next.weightKg > 0
        ? `${spokenNumber(toDisplayWeight(next.weightKg, unit))} ${unit === 'kg' ? 'kilos' : 'libras'} por ${next.reps}`
        : `${next.reps} repeticiones`;
    return `Fin del descanso. Siguiente: ${exercise.exercise.name}, ${kind}, ${load}.`;
  }
  return 'Fin del descanso.';
}
