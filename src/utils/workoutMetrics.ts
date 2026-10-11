import type { ExerciseSessionMetrics, SetLog } from '../types/types';
import { getWorkingSets } from './progressiveOverload';

type MetricSet = Pick<SetLog, 'setNumber' | 'weightKg' | 'reps' | 'isCompleted' | 'isWarmup'>;

const round1 = (value: number): number => Math.round(value * 10) / 10;

/**
 * 1RM estimado con la fórmula de Epley: peso × (1 + reps / 30).
 * Con 1 rep devuelve el peso tal cual. Pierde precisión por encima de ~12 reps.
 */
export function estimateOneRepMax(weightKg: number, reps: number): number | null {
  if (reps < 1 || weightKg <= 0) return null;
  if (reps === 1) return weightKg;
  return round1(weightKg * (1 + reps / 30));
}

/** Métricas de un ejercicio en una sesión, sobre series completadas y sin calentamiento. */
export function calculateSessionMetrics(sets: readonly MetricSet[]): ExerciseSessionMetrics {
  const working = getWorkingSets(sets);

  let totalReps = 0;
  let totalVolumeKg = 0;
  let topWeightKg: number | null = null;
  let estimatedOneRepMaxKg: number | null = null;

  for (const set of working) {
    totalReps += set.reps;
    totalVolumeKg += set.weightKg * set.reps;
    topWeightKg = Math.max(topWeightKg ?? 0, set.weightKg);
    const e1rm = estimateOneRepMax(set.weightKg, set.reps);
    if (e1rm !== null) estimatedOneRepMaxKg = Math.max(estimatedOneRepMaxKg ?? 0, e1rm);
  }

  return {
    workingSets: working.length,
    totalReps,
    totalVolumeKg: round1(totalVolumeKg),
    topWeightKg,
    estimatedOneRepMaxKg,
  };
}
