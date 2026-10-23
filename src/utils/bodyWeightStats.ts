import type { BodyWeightLog, LocalDateString } from '../types/types';
import { addDays } from './dates';

export const WEIGHT_PERIODS = ['1m', '3m', '6m', '1y', 'all'] as const;
export type WeightPeriod = (typeof WEIGHT_PERIODS)[number];

export const WEIGHT_PERIOD_LABELS: Readonly<Record<WeightPeriod, string>> = {
  '1m': '1 mes',
  '3m': '3 meses',
  '6m': '6 meses',
  '1y': '1 año',
  all: 'Siempre',
};

const PERIOD_DAYS: Readonly<Record<Exclude<WeightPeriod, 'all'>, number>> = {
  '1m': 30,
  '3m': 91,
  '6m': 182,
  '1y': 365,
};

/** Registros dentro del período que termina hoy (incluido). Mantiene el orden recibido. */
export function filterByPeriod(
  logs: readonly BodyWeightLog[],
  period: WeightPeriod,
  today: LocalDateString,
): BodyWeightLog[] {
  if (period === 'all') return [...logs];
  const since = addDays(today, -PERIOD_DAYS[period]);
  return logs.filter((log) => log.loggedOn >= since && log.loggedOn <= today);
}

export interface WeightStats {
  latestKg: number;
  minKg: number;
  maxKg: number;
  /** Último menos el primero del período (negativo = bajó). */
  changeKg: number;
  count: number;
}

/** null si no hay registros. */
export function summarizeWeights(logs: readonly BodyWeightLog[]): WeightStats | null {
  if (logs.length === 0) return null;
  const byDate = [...logs].sort((a, b) => a.loggedOn.localeCompare(b.loggedOn));
  const weights = byDate.map((log) => log.weightKg);
  const first = weights[0] ?? 0;
  const latest = weights[weights.length - 1] ?? 0;
  return {
    latestKg: latest,
    minKg: Math.min(...weights),
    maxKg: Math.max(...weights),
    changeKg: Math.round((latest - first) * 100) / 100,
    count: logs.length,
  };
}
