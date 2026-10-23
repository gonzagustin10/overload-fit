import type { LocalDateString } from '../types/types';
import { addDays, parseLocalDate } from './dates';

/**
 * Racha de entrenamiento. Cuenta días corridos (entrenados y de descanso) desde que empezó:
 * - Entrenar cualquier día suma.
 * - Hasta 2 días seguidos de descanso no la cortan.
 * - El 3er día sin entrenar es el último para salvarla ("en riesgo"); si termina sin entrenar,
 *   la racha se pierde.
 */
export const MAX_REST_DAYS = 2;

export type StreakStatus =
  /** Hoy ya entrenó. */
  | 'trained_today'
  /** Descanso dentro de lo permitido: la racha sigue. */
  | 'resting'
  /** Hoy es el último día para entrenar y no perderla. */
  | 'at_risk'
  /** No hay racha activa. */
  | 'none';

export interface StreakInfo {
  /** Días de la racha actual (incluye hoy si sigue viva). 0 si no hay. */
  currentDays: number;
  /** Días entrenados dentro de la racha actual. */
  trainedDays: number;
  /** La racha más larga de la historia (en días). */
  bestDays: number;
  status: StreakStatus;
  /** Último día para entrenar sin perder la racha (null si no hay racha). */
  deadline: LocalDateString | null;
}

/** Hora del aviso de "racha en riesgo" el último día. */
export const STREAK_REMINDER_HOUR = 20;

/**
 * Cuándo avisar que la racha está en riesgo: el día límite a las 20 h, si todavía no pasó.
 * null si no hay racha que cuidar o la hora ya pasó.
 */
export function streakReminderDate(streak: StreakInfo, now: Date): Date | null {
  if (!streak.deadline || streak.status === 'none') return null;
  const at = parseLocalDate(streak.deadline);
  at.setHours(STREAK_REMINDER_HOUR, 0, 0, 0);
  return at > now ? at : null;
}

const daysBetween = (from: LocalDateString, to: LocalDateString): number =>
  Math.round((parseLocalDate(to).getTime() - parseLocalDate(from).getTime()) / 86_400_000);

/** @param trainedDates días (locales) con al menos un entrenamiento, en cualquier orden y con repetidos. */
export function computeStreak(trainedDates: readonly LocalDateString[], today: LocalDateString): StreakInfo {
  const days = [...new Set(trainedDates)].filter((d) => d <= today).sort();
  if (days.length === 0) return { currentDays: 0, trainedDays: 0, bestDays: 0, status: 'none', deadline: null };

  // Corridas: días entrenados separados por, como mucho, MAX_REST_DAYS días de descanso.
  const runs: { start: LocalDateString; end: LocalDateString; trained: number }[] = [];
  for (const day of days) {
    const last = runs[runs.length - 1];
    if (last && daysBetween(last.end, day) <= MAX_REST_DAYS + 1) {
      last.end = day;
      last.trained += 1;
    } else {
      runs.push({ start: day, end: day, trained: 1 });
    }
  }

  const current = runs[runs.length - 1];
  const sinceLast = current ? daysBetween(current.end, today) : Infinity;
  const alive = current !== undefined && sinceLast <= MAX_REST_DAYS + 1;
  const currentDays = alive && current ? daysBetween(current.start, today) + 1 : 0;
  const bestDays = Math.max(currentDays, ...runs.map((r) => daysBetween(r.start, r.end) + 1));

  const status: StreakStatus = !alive
    ? 'none'
    : sinceLast === 0
      ? 'trained_today'
      : sinceLast <= MAX_REST_DAYS
        ? 'resting'
        : 'at_risk';

  return {
    currentDays,
    trainedDays: alive && current ? current.trained : 0,
    bestDays,
    status,
    deadline: alive && current ? addDays(current.end, MAX_REST_DAYS + 1) : null,
  };
}
