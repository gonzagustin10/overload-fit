import type { GripSelection, ISODateString, UUID } from '../types/types';
import { describeGrip, gripKey, groupByGrip } from './grip';
import { estimateOneRepMax } from './workoutMetrics';

export interface PrWorkout {
  startedAt: ISODateString;
  finishedAt: ISODateString | null;
  exercises: {
    exercise: { id: UUID; name: string };
    sets: ({ weightKg: number; reps: number; isCompleted: boolean; isWarmup: boolean } & Partial<GripSelection>)[];
  }[];
}

export interface RecentPr {
  exerciseId: UUID;
  exerciseName: string;
  startedAt: ISODateString;
  /** Serie con la que se logró la marca. */
  weightKg: number;
  reps: number;
  /** Mejora en kg de 1RM estimado (ejercicios con peso). */
  deltaKg: number | null;
  /** Mejora en repeticiones (ejercicios sin peso). */
  deltaReps: number | null;
}

const round1 = (v: number): number => Math.round(v * 10) / 10;

/**
 * Últimos PRs a partir de las sesiones cargadas. Por ejercicio y en orden cronológico, una sesión
 * es PR si supera lo mejor de las anteriores (1RM estimado con peso; repeticiones sin peso). Se
 * compara por agarre: el supino no se mide contra el prono. La primera vez que se hace un ejercicio
 * (o un agarre) no cuenta. Devuelve los más recientes primero.
 */
export function computeRecentPrs(workouts: readonly PrWorkout[], limit = 3): RecentPr[] {
  const sorted = workouts
    .filter((w) => w.finishedAt)
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  const best = new Map<string, { oneRm: number; reps: number }>();
  const prs: RecentPr[] = [];

  for (const w of sorted) {
    for (const group of w.exercises) {
      // Cada agarre del ejercicio se evalúa por separado.
      for (const gripSets of groupByGrip(group.sets)) {
        const working = gripSets.filter((s) => s.isCompleted && !s.isWarmup && s.reps > 0);
        if (working.length === 0) continue;
        const key = `${group.exercise.id}#${gripKey(gripSets[0])}`;
        const gripLabel = describeGrip(gripSets[0]);

        let topSet = working[0]!;
        let topOneRm = 0;
        let topReps = 0;
        for (const s of working) {
          const e1 = estimateOneRepMax(s.weightKg, s.reps) ?? 0;
          if (e1 > topOneRm) {
            topOneRm = e1;
            topSet = s;
          }
          topReps = Math.max(topReps, s.reps);
        }
        const weighted = topOneRm > 0;
        if (!weighted) topSet = working.reduce((a, s) => (s.reps > a.reps ? s : a));

        const prev = best.get(key);
        if (prev) {
          const isPr = weighted ? prev.oneRm > 0 && topOneRm > prev.oneRm : prev.oneRm === 0 && topReps > prev.reps;
          if (isPr) {
            prs.push({
              exerciseId: group.exercise.id,
              exerciseName: gripLabel ? `${group.exercise.name} (${gripLabel})` : group.exercise.name,
              startedAt: w.startedAt,
              weightKg: topSet.weightKg,
              reps: topSet.reps,
              deltaKg: weighted ? round1(topOneRm - prev.oneRm) : null,
              deltaReps: weighted ? null : topReps - prev.reps,
            });
          }
        }
        best.set(key, {
          oneRm: Math.max(prev?.oneRm ?? 0, topOneRm),
          reps: Math.max(prev?.reps ?? 0, topReps),
        });
      }
    }
  }
  return prs.sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).slice(0, limit);
}
