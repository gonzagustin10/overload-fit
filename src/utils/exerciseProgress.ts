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

export const PROGRESS_RANGES = ['1m', '3m', '6m', 'all'] as const;
export type ProgressRange = (typeof PROGRESS_RANGES)[number];

export const PROGRESS_RANGE_LABELS: Readonly<Record<ProgressRange, string>> = {
  '1m': '1 m',
  '3m': '3 m',
  '6m': '6 m',
  all: 'Todo',
};

const DAY_MS = 86_400_000;
const RANGE_DAYS: Readonly<Record<Exclude<ProgressRange, 'all'>, number>> = { '1m': 30, '3m': 90, '6m': 180 };

/** Puntos dentro del rango (contando hacia atrás desde `now`). 'all' devuelve todo. */
export function filterByRange<T extends { x: number }>(points: readonly T[], range: ProgressRange, now: number = Date.now()): T[] {
  if (range === 'all') return [...points];
  const from = now - RANGE_DAYS[range] * DAY_MS;
  return points.filter((p) => p.x >= from);
}

export interface SessionTrend {
  /** Sesiones en los últimos `days` días. */
  current: number;
  /** Sesiones en los `days` días anteriores a esos. */
  previous: number;
  /** current - previous. */
  delta: number;
  /** null si no hay período anterior con datos con el cual comparar. */
  percent: number | null;
}

/** Cantidad de sesiones del período reciente contra el período anterior de igual duración. */
export function sessionTrend(history: readonly ExerciseHistoryEntry[], now: number = Date.now(), days = 30): SessionTrend {
  const span = days * DAY_MS;
  let current = 0;
  let previous = 0;
  for (const h of history) {
    const t = Date.parse(h.startedAt);
    if (Number.isNaN(t) || t > now) continue;
    if (t >= now - span) current += 1;
    else if (t >= now - 2 * span) previous += 1;
  }
  return { current, previous, delta: current - previous, percent: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null };
}

/** Variación porcentual entre el primer y el último punto de una serie (null si no hay con qué comparar). */
export function seriesPercentChange(points: readonly { x: number; y: number }[]): number | null {
  if (points.length < 2) return null;
  const sorted = [...points].sort((a, b) => a.x - b.x);
  const first = sorted[0]?.y ?? 0;
  const last = sorted[sorted.length - 1]?.y ?? 0;
  if (first <= 0) return null;
  return Math.round(((last - first) / first) * 100);
}
