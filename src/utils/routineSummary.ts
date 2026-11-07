import type { MuscleGroup, SplitWithDays, UUID, WorkoutLog } from '../types/types';
import { getNextSplitDay } from './nextSplitDay';

type SplitLike = Pick<SplitWithDays, 'days'>;

/**
 * Músculos principales que trabaja la rutina, del más al menos entrenado (por series
 * objetivo sumadas). Solo cuenta el grupo primario; "cuerpo completo" no se lista.
 */
export function getRoutineMuscles(split: SplitLike, limit = 4): MuscleGroup[] {
  const sets = new Map<MuscleGroup, number>();
  for (const day of split.days) {
    for (const e of day.exercises) {
      const group = e.exercise.muscleGroup;
      if (group === 'full_body') continue;
      sets.set(group, (sets.get(group) ?? 0) + e.targetSets);
    }
  }
  return [...sets.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([group]) => group);
}

type WorkoutRef = Pick<WorkoutLog, 'splitDayId' | 'startedAt' | 'finishedAt'>;

/** Última sesión finalizada de la rutina (la más reciente de cualquiera de sus días). */
function findLatest(dayIds: ReadonlySet<UUID>, workouts: readonly WorkoutRef[]): WorkoutRef | null {
  let latest: WorkoutRef | null = null;
  for (const w of workouts) {
    if (!w.finishedAt || !w.splitDayId || !dayIds.has(w.splitDayId)) continue;
    if (!latest || Date.parse(w.startedAt) > Date.parse(latest.startedAt)) latest = w;
  }
  return latest;
}

/** Fecha (ISO) de la última sesión finalizada de la rutina, o null si nunca se entrenó. */
export function getLastTrainedAt(split: SplitLike, workouts: readonly WorkoutRef[]): string | null {
  return findLatest(new Set(split.days.map((d) => d.id)), workouts)?.startedAt ?? null;
}

/**
 * Día que toca de esta rutina: el siguiente al último que se entrenó de ella (en ciclo).
 * Si nunca se entrenó, el primero.
 */
export function getSuggestedDayForSplit<T extends SplitLike['days'][number]>(
  split: { days: readonly T[] },
  workouts: readonly WorkoutRef[],
): T | null {
  const latest = findLatest(new Set(split.days.map((d) => d.id)), workouts);
  return getNextSplitDay(split.days, latest?.splitDayId ?? null);
}

const startOfDay = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Fecha relativa en español por días calendario: "Hoy", "Ayer", "Hace 3 días", "Hace 2 semanas"... */
export function formatRelativeDate(iso: string, now: Date = new Date()): string {
  const days = Math.max(0, Math.round((startOfDay(now) - startOfDay(new Date(iso))) / 86_400_000));
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  if (days < 7) return `Hace ${days} días`;
  if (days < 30) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? 'Hace 1 semana' : `Hace ${weeks} semanas`;
  }
  if (days < 365) {
    const months = Math.floor(days / 30);
    return months === 1 ? 'Hace 1 mes' : `Hace ${months} meses`;
  }
  const years = Math.floor(days / 365);
  return years === 1 ? 'Hace 1 año' : `Hace ${years} años`;
}
