import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getRepositories } from '../db/repositories';
import { requireUserId } from '../store/useAuthStore';
import { toErrorMessage } from '../store/storeUtils';
import { useProfileStore } from '../store/useProfileStore';
import type { Exercise, Sex, UUID, WeightUnit } from '../types/types';
import {
  computeRank,
  globalRank,
  muscleRanks,
  rankIncrementKg,
  type ExerciseRank,
  type GlobalRank,
  type MuscleRank,
} from '../utils/rankings';

export type MissingForRanks = 'sex' | 'body_weight' | 'both';

/** Lo que hace falta para calcular rangos: sexo y un peso corporal registrado. */
export function useRankContext(): {
  sex: Sex | null;
  bodyWeightKg: number | null;
  unit: WeightUnit;
  missing: MissingForRanks | null;
} {
  const sex = useProfileStore((s) => s.profile.sex);
  const unit = useProfileStore((s) => s.profile.weightUnit);
  // La lista viene ordenada del registro más reciente al más antiguo.
  const bodyWeightKg = useProfileStore((s) => s.bodyWeights[0]?.weightKg ?? null);
  const missing: MissingForRanks | null =
    sex === null && bodyWeightKg === null ? 'both' : sex === null ? 'sex' : bodyWeightKg === null ? 'body_weight' : null;
  return { sex, bodyWeightKg, unit, missing };
}

export interface RankedExercise extends ExerciseRank {
  exercise: Exercise;
}

export interface RanksData {
  exercises: RankedExercise[];
  muscles: MuscleRank[];
  global: GlobalRank | null;
}

export type RanksState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'missing'; missing: MissingForRanks }
  | { status: 'ready'; data: RanksData };

/** Rangos de todos los ejercicios con historial. Se recalcula al volver a la pantalla. */
export function useRanks(): { state: RanksState; reload: () => Promise<void> } {
  const { sex, bodyWeightKg, unit, missing } = useRankContext();
  const [state, setState] = useState<RanksState>({ status: 'loading' });

  const load = useCallback(async () => {
    if (missing || sex === null || bodyWeightKg === null) {
      setState({ status: 'missing', missing: missing ?? 'both' });
      return;
    }
    try {
      const userId = requireUserId();
      const repos = await getRepositories();
      const [best, catalog] = await Promise.all([repos.workouts.getBestLifts(userId), repos.exercises.getAll(userId)]);
      const byId = new Map<UUID, Exercise>(catalog.map((e) => [e.id, e]));

      const exercises: RankedExercise[] = [];
      for (const [exerciseId, lift] of Object.entries(best)) {
        const exercise = byId.get(exerciseId);
        if (!exercise) continue;
        const rank = computeRank({ exerciseId, best: lift, bodyWeightKg, sex, incrementKg: rankIncrementKg(exercise.equipment, unit) });
        if (rank) exercises.push({ ...rank, exercise });
      }
      exercises.sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name, 'es'));

      const muscles = muscleRanks(exercises, byId);
      setState({ status: 'ready', data: { exercises, muscles, global: globalRank(muscles) } });
    } catch (error) {
      setState({ status: 'error', message: toErrorMessage(error) });
    }
  }, [missing, sex, bodyWeightKg, unit]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return { state, reload: load };
}
