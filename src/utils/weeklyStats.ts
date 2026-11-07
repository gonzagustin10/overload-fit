import type { ISODateString, LocalDateString } from '../types/types';
import { addDays, toLocalDate } from './dates';
import { minutesBetween } from './format';

/** Lo mínimo que se necesita de una sesión (compatible con WorkoutDetail). */
export interface StatsWorkout {
  startedAt: ISODateString;
  finishedAt: ISODateString | null;
  exercises: { sets: { weightKg: number; reps: number; isCompleted: boolean; isWarmup: boolean }[] }[];
}

export interface WeekStats {
  /** Lunes (fecha local) con el que empieza la semana. */
  weekStart: LocalDateString;
  sessions: number;
  volumeKg: number;
  minutes: number;
}

/** Lunes de la semana de una fecha local. */
export function mondayOf(date: LocalDateString): LocalDateString {
  const [y, m, d] = date.split('-').map(Number);
  const dow = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1).getDay();
  return addDays(date, -((dow + 6) % 7));
}

/**
 * Estadísticas por semana (lunes a domingo) de las últimas `weeks` semanas, de la más vieja a la
 * semana en curso. Solo cuentan las sesiones terminadas; el volumen, las series efectivas.
 */
export function computeWeeklyStats(
  workouts: readonly StatsWorkout[],
  today: LocalDateString = toLocalDate(),
  weeks = 6,
): WeekStats[] {
  const currentMonday = mondayOf(today);
  const result: WeekStats[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    result.push({ weekStart: addDays(currentMonday, -7 * i), sessions: 0, volumeKg: 0, minutes: 0 });
  }
  const index = new Map(result.map((w, i) => [w.weekStart, i]));

  for (const w of workouts) {
    if (!w.finishedAt) continue;
    const slot = index.get(mondayOf(toLocalDate(new Date(w.startedAt))));
    if (slot === undefined) continue;
    const week = result[slot]!;
    week.sessions += 1;
    week.minutes += minutesBetween(w.startedAt, w.finishedAt);
    for (const group of w.exercises) {
      for (const set of group.sets) {
        if (set.isCompleted && !set.isWarmup) week.volumeKg += set.weightKg * set.reps;
      }
    }
  }
  return result;
}

/**
 * Variación porcentual frente a la semana anterior. null si no hay semana previa con datos
 * (valor previo 0) para no mostrar un "+∞ %".
 */
export function trendPercent(current: number, previous: number): number | null {
  if (!(previous > 0)) return null;
  return ((current - previous) / previous) * 100;
}

/** 6.24 → "+6,2 %"; -3 → "-3 %"; 0 → "0 %". Una decimal, coma decimal. */
export function formatTrend(percent: number): string {
  const rounded = Math.round(percent * 10) / 10;
  if (rounded === 0) return '0 %';
  const text = Math.abs(rounded).toString().replace('.', ',');
  return `${rounded > 0 ? '+' : '-'}${text} %`;
}
