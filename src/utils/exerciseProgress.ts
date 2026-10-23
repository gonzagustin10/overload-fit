import type { ExerciseHistoryEntry } from '../types/types';

export const PROGRESS_METRICS = ['one_rep_max', 'top_weight', 'volume', 'reps'] as const;
export type ProgressMetric = (typeof PROGRESS_METRICS)[number];

export const PROGRESS_METRIC_LABELS: Readonly<Record<ProgressMetric, string>> = {
  one_rep_max: '1RM estimado',
  top_weight: 'Peso máximo',
  volume: 'Volumen',
  reps: 'Reps totales',
};

/** Métricas que tienen sentido según el ejercicio: sin peso solo se miden las reps. */
export function availableMetrics(history: readonly ExerciseHistoryEntry[]): ProgressMetric[] {
  const usesWeight = history.some((h) => (h.topWeightKg ?? 0) > 0);
  return usesWeight ? ['one_rep_max', 'top_weight', 'volume'] : ['reps'];
}

/** Puntos (fecha, valor) del más viejo al más nuevo. Las sesiones sin valor se omiten. */
export function progressSeries(
  history: readonly ExerciseHistoryEntry[],
  metric: ProgressMetric,
): { x: number; y: number }[] {
  const value = (h: ExerciseHistoryEntry): number | null => {
    switch (metric) {
      case 'one_rep_max':
        return h.estimatedOneRepMaxKg;
      case 'top_weight':
        return h.topWeightKg;
      case 'volume':
        return h.totalVolumeKg > 0 ? h.totalVolumeKg : null;
      case 'reps':
        return h.totalReps > 0 ? h.totalReps : null;
    }
  };
  return history
    .map((h) => ({ x: Date.parse(h.startedAt), y: value(h) }))
    .filter((p): p is { x: number; y: number } => p.y !== null)
    .sort((a, b) => a.x - b.x);
}
