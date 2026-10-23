import type { Equipment, MuscleGroup } from '../types/types';

/** Series de aproximación antes del peso de trabajo: % del peso de trabajo y reps. */
const RAMP = [
  { percent: 50, reps: 8 },
  { percent: 70, reps: 5 },
] as const;

/** La barra olímpica vacía: menos que esto no se puede cargar. */
const BAR_KG = 20;

const MINIMUM_KG: Readonly<Partial<Record<Equipment, number>>> = { barbell: BAR_KG };

export interface WarmupSet {
  weightKg: number;
  reps: number;
}

/**
 * Series de calentamiento para un peso de trabajo, redondeadas al incremento del equipamiento.
 * Se omiten los escalones que quedarían iguales al anterior o que no bajan del peso de trabajo
 * (p. ej. en barra con 25 kg de trabajo solo queda la barra vacía).
 */
export function buildWarmupSets(workingWeightKg: number, incrementKg: number, equipment: Equipment): WarmupSet[] {
  if (workingWeightKg <= 0 || equipment === 'bodyweight') return [];
  const minimum = MINIMUM_KG[equipment] ?? 0;
  const sets: WarmupSet[] = [];
  for (const step of RAMP) {
    const raw = (workingWeightKg * step.percent) / 100;
    const weightKg = Math.max(minimum, Math.round(raw / incrementKg) * incrementKg);
    const rounded = Math.round(weightKg * 100) / 100;
    if (rounded <= 0 || rounded >= workingWeightKg) continue;
    if (sets.some((s) => s.weightKg === rounded)) continue;
    sets.push({ weightKg: rounded, reps: step.reps });
  }
  return sets;
}

interface WarmupCandidate {
  exercise: { muscleGroup: MuscleGroup; equipment: Equipment };
  workingWeightKg: number;
}

/**
 * A qué ejercicios se les agrega calentamiento: al primero de cada grupo muscular principal
 * que use peso. Los siguientes del mismo grupo ya llegan con el músculo caliente.
 */
export function exercisesToWarmUp(exercises: readonly WarmupCandidate[]): number[] {
  const warmed = new Set<MuscleGroup>();
  const indexes: number[] = [];
  exercises.forEach((e, index) => {
    if (e.workingWeightKg <= 0 || e.exercise.equipment === 'bodyweight' || warmed.has(e.exercise.muscleGroup)) return;
    warmed.add(e.exercise.muscleGroup);
    indexes.push(index);
  });
  return indexes;
}

/** Minutos que suma el calentamiento: ~1 minuto por serie de aproximación. */
export const WARMUP_MINUTES_PER_SET = 1;
