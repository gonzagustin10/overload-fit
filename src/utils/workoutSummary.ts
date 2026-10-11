import type { ProgressionSuggestion, SetLog, WorkoutWithSets } from '../types/types';
import { formatWeight, minutesBetween } from './format';
import { calculateSessionMetrics } from './workoutMetrics';

type CompletableSet = Pick<SetLog, 'isCompleted'>;

/** Series que el usuario no marcó como completadas. */
export function countIncompleteSets(exercises: readonly { sets: readonly CompletableSet[] }[]): number {
  return exercises.reduce((total, ex) => total + ex.sets.filter((s) => !s.isCompleted).length, 0);
}

export interface WorkoutSummary {
  totalVolumeKg: number;
  completedSets: number;
  durationMinutes: number;
  exerciseCount: number;
}

/** Resumen de una sesión finalizada (volumen y series sobre series efectivas). */
export function summarizeWorkout(workout: WorkoutWithSets): WorkoutSummary {
  const byExercise = new Map<string, SetLog[]>();
  for (const set of workout.sets) {
    byExercise.set(set.exerciseId, [...(byExercise.get(set.exerciseId) ?? []), set]);
  }

  let totalVolumeKg = 0;
  let completedSets = 0;
  let exerciseCount = 0;
  for (const sets of byExercise.values()) {
    const metrics = calculateSessionMetrics(sets);
    totalVolumeKg += metrics.totalVolumeKg;
    completedSets += metrics.workingSets;
    if (metrics.workingSets > 0) exerciseCount += 1;
  }

  return {
    totalVolumeKg: Math.round(totalVolumeKg * 10) / 10,
    completedSets,
    durationMinutes: workout.finishedAt ? minutesBetween(workout.startedAt, workout.finishedAt) : 0,
    exerciseCount,
  };
}

/** Texto corto para la insignia de progresión de cada ejercicio. */
export function formatSuggestion(
  suggestion: ProgressionSuggestion,
  range: { repRangeMin: number; repRangeMax: number },
): string {
  const reps = `${range.repRangeMin}-${range.repRangeMax} reps`;
  switch (suggestion.action) {
    case 'start':
      return `Primera vez: elegí un peso para ${reps}`;
    case 'increase_weight': {
      const jump = (suggestion.suggestedWeightKg ?? 0) - (suggestion.previousWeightKg ?? 0);
      const delta = suggestion.previousWeightKg !== null && jump > 0 ? ` (+${formatWeight(jump)})` : '';
      return `Subí a ${formatWeight(suggestion.suggestedWeightKg ?? 0)} kg${delta} × ${reps}`;
    }
    case 'increase_reps': {
      const targets = [...new Set(suggestion.sets.map((s) => s.targetReps))];
      const target = targets.length === 1 ? `${targets[0]} reps` : `${suggestion.sets.map((s) => s.targetReps).join('/')} reps`;
      return `Mantené ${formatWeight(suggestion.suggestedWeightKg ?? 0)} kg e intentá ${target}`;
    }
  }
}
