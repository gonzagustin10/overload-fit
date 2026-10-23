import type { RankChangeView } from '../components/workout/WorkoutSummaryModal';
import { useProfileStore } from '../store/useProfileStore';
import type { Exercise, UUID } from '../types/types';
import { sessionRankChanges } from '../utils/sessionRanks';

/**
 * Los rangos que subieron con la sesión recién terminada, listos para el resumen.
 * Vacío si falta el sexo o el peso corporal (sin ellos no hay rangos).
 */
export function rankChangesForSummary(
  history: Parameters<typeof sessionRankChanges>[0],
  saved: Parameters<typeof sessionRankChanges>[1],
  exercises: ReadonlyMap<UUID, Exercise>,
): RankChangeView[] {
  const { profile, bodyWeights } = useProfileStore.getState();
  const bodyWeightKg = bodyWeights[0]?.weightKg;
  if (!profile.sex || !bodyWeightKg) return [];
  try {
    return sessionRankChanges(history, saved, { sex: profile.sex, bodyWeightKg, unit: profile.weightUnit, exercises }).map((c) => ({
      exerciseName: exercises.get(c.exerciseId)?.name ?? 'Ejercicio',
      fromTierIndex: c.fromTierIndex,
      toTierIndex: c.toTierIndex,
    }));
  } catch {
    // Un error calculando rangos nunca debe impedir mostrar el resumen.
    return [];
  }
}
