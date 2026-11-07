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

// ---------------------------------------------------------------------------
// Heatmap mensual (cuadrícula L–D de un mes con intensidad por día)
// ---------------------------------------------------------------------------

export interface MonthRef {
  year: number;
  /** 0 = enero … 11 = diciembre. */
  month: number;
}

export interface MonthCell {
  date: LocalDateString;
  /** Pertenece al mes mostrado (false = relleno de las semanas de los bordes). */
  inMonth: boolean;
  /** Posterior a hoy. */
  future: boolean;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');
const toDateString = (year: number, month: number, day: number): LocalDateString =>
  `${year}-${pad2(month + 1)}-${pad2(day)}` as LocalDateString;

export const monthOf = (date: LocalDateString): MonthRef => ({
  year: Number(date.slice(0, 4)),
  month: Number(date.slice(5, 7)) - 1,
});

/** Mes desplazado `delta` meses (acepta negativos y cruza de año). */
export function shiftMonth(ref: MonthRef, delta: number): MonthRef {
  const index = ref.year * 12 + ref.month + delta;
  return { year: Math.floor(index / 12), month: ((index % 12) + 12) % 12 };
}

/** No se puede avanzar más allá del mes actual. */
export const canGoToNextMonth = (ref: MonthRef, today: LocalDateString): boolean => {
  const current = monthOf(today);
  return ref.year * 12 + ref.month < current.year * 12 + current.month;
};

/** Primer día (YYYY-MM-DD) del mes. */
export const firstDayOfMonth = (ref: MonthRef): LocalDateString => toDateString(ref.year, ref.month, 1);

/** Semanas (filas) de lunes a domingo que cubren el mes, completando con días de los meses vecinos. */
export function buildMonthGrid(ref: MonthRef, today: LocalDateString): MonthCell[][] {
  const first = firstDayOfMonth(ref);
  const daysInMonth = new Date(ref.year, ref.month + 1, 0).getDate();
  const last = toDateString(ref.year, ref.month, daysInMonth);
  const start = addDays(first, -weekdayIndex(first));
  const end = addDays(last, 6 - weekdayIndex(last));

  const weeks: MonthCell[][] = [];
  for (let day = start; day <= end; day = addDays(day, 1)) {
    if (weekdayIndex(day) === 0) weeks.push([]);
    weeks[weeks.length - 1]?.push({ date: day, inMonth: day >= first && day <= last, future: day > today });
  }
  return weeks;
}

/** Lo entrenado en un día: cuántas sesiones y cuánto volumen (0 si no se conoce). */
export interface DayActivity {
  sessions: number;
  volumeKg: number;
}

export type Intensity = 0 | 1 | 2 | 3 | 4;

/**
 * Intensidad 0–4 de un día. 0 = descanso. Un día entrenado es al menos 1 (aunque se desconozca
 * el volumen); sube con el volumen relativo al día más fuerte del mes y +1 si hubo 2 o más sesiones.
 */
export function dayIntensity(activity: DayActivity | undefined, maxVolumeKg: number): Intensity {
  if (!activity || activity.sessions <= 0) return 0;
  let level = 1;
  if (maxVolumeKg > 0 && activity.volumeKg > 0) {
    const ratio = activity.volumeKg / maxVolumeKg;
    level = ratio >= 0.67 ? 3 : ratio >= 0.34 ? 2 : 1;
  }
  if (activity.sessions >= 2) level += 1;
  return Math.min(4, level) as Intensity;
}

/** Agrupa sesiones por día local. `toDay` convierte el inicio de la sesión a su día. */
export function groupActivityByDay<T extends { startedAt: string; volumeKg: number }>(
  sessions: readonly T[],
  toDay: (iso: string) => LocalDateString,
): Map<LocalDateString, DayActivity> {
  const days = new Map<LocalDateString, DayActivity>();
  for (const s of sessions) {
    const day = toDay(s.startedAt);
    const current = days.get(day) ?? { sessions: 0, volumeKg: 0 };
    days.set(day, { sessions: current.sessions + 1, volumeKg: current.volumeKg + s.volumeKg });
  }
  return days;
}

/** Cantidad de días distintos con entrenamiento dentro del mes (hasta `today`, para el subtítulo "N sesiones en <mes>"). */
export function countTrainingDaysInMonth(
  trainingDays: readonly LocalDateString[],
  ref: MonthRef,
  today: LocalDateString,
): number {
  const prefix = firstDayOfMonth(ref).slice(0, 7);
  return new Set(trainingDays.filter((d) => d.startsWith(prefix) && d <= today)).size;
}
