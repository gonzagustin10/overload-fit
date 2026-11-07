import { useEffect, useMemo, useState } from 'react';

import { getRepositories } from '../db/repositories';
import { requireUserId } from '../store/useAuthStore';
import type { UUID, WorkoutDetail } from '../types/types';
import type { RecordSet } from '../utils/personalRecords';
import { sessionRecords, type SessionRecord } from '../utils/sessionRecords';

/** Series efectivas de cada ejercicio. Se guardan mientras la "firma" del historial no cambie. */
interface HistoryCache {
  signature: string;
  byExercise: Record<UUID, RecordSet[]>;
}

/**
 * Récords que batió cada sesión (por ejercicio). Trae el historial de cada ejercicio una sola vez
 * (se vuelve a pedir solo si cambia `signature`: sesiones nuevas o borradas) y calcula en memoria.
 *
 * @param signature cambia cuando el historial cambia (ej. días entrenados + sesión más reciente).
 */
export function useSessionRecords(
  workouts: readonly WorkoutDetail[],
  signature: string,
): ReadonlyMap<UUID, ReadonlyMap<UUID, SessionRecord[]>> {
  const [cache, setCache] = useState<HistoryCache>({ signature, byExercise: {} });

  useEffect(() => {
    const known = cache.signature === signature ? cache.byExercise : {};
    const missing = [...new Set(workouts.flatMap((w) => w.exercises.map((g) => g.exercise.id)))].filter((id) => !known[id]);
    if (cache.signature === signature && missing.length === 0) return;

    let cancelled = false;
    void (async () => {
      try {
        const { workouts: repo } = await getRepositories();
        const userId = requireUserId();
        const loaded = await Promise.all(missing.map(async (id) => [id, await repo.getRecordSets(id, userId)] as const));
        if (cancelled) return;
        setCache({ signature, byExercise: { ...known, ...Object.fromEntries(loaded) } });
      } catch {
        // Sin récords no se muestra la insignia; el historial sigue funcionando.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [workouts, signature, cache]);

  return useMemo(() => {
    const result = new Map<UUID, ReadonlyMap<UUID, SessionRecord[]>>();
    if (cache.signature !== signature) return result;
    for (const workout of workouts) {
      const records = sessionRecords(cache.byExercise, workout);
      if (records.size > 0) result.set(workout.id, records);
    }
    return result;
  }, [workouts, cache, signature]);
}
