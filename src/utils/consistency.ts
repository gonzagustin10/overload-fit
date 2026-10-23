import type { LocalDateString } from '../types/types';
import { addDays, parseLocalDate } from './dates';

export const CONSISTENCY_PERIODS = ['1m', '3m', '6m', '1y'] as const;
export type ConsistencyPeriod = (typeof CONSISTENCY_PERIODS)[number];

export const CONSISTENCY_PERIOD_LABELS: Readonly<Record<ConsistencyPeriod, string>> = {
  '1m': '1 mes',
  '3m': '3 meses',
  '6m': '6 meses',
  '1y': '1 año',
};

const PERIOD_DAYS: Readonly<Record<ConsistencyPeriod, number>> = { '1m': 30, '3m': 91, '6m': 182, '1y': 365 };

export interface CalendarCell {
  date: LocalDateString;
  trained: boolean;
  /** Fuera del período (relleno de la primera semana) o en el futuro (resto de la última). */
  outside: boolean;
}

export interface Consistency {
  totalDays: number;
  trainedDays: number;
  /** Promedio de días entrenados por semana en el período. */
  perWeek: number;
  /** Semanas (columnas) de lunes a domingo, de la más vieja a la más nueva. */
  weeks: CalendarCell[][];
}

/** Lunes = 0 … domingo = 6. */
const weekdayIndex = (date: LocalDateString): number => (parseLocalDate(date).getDay() + 6) % 7;

export function computeConsistency(
  trainedDates: readonly LocalDateString[],
  period: ConsistencyPeriod,
  today: LocalDateString,
): Consistency {
  const totalDays = PERIOD_DAYS[period];
  const first = addDays(today, -(totalDays - 1));
  const trained = new Set(trainedDates.filter((d) => d >= first && d <= today));

  const start = addDays(first, -weekdayIndex(first));
  const end = addDays(today, 6 - weekdayIndex(today));
  const weeks: CalendarCell[][] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    if (weekdayIndex(day) === 0) weeks.push([]);
    weeks[weeks.length - 1]?.push({ date: day, trained: trained.has(day), outside: day < first || day > today });
  }

  return {
    totalDays,
    trainedDays: trained.size,
    perWeek: Math.round((trained.size / (totalDays / 7)) * 10) / 10,
    weeks,
  };
}
