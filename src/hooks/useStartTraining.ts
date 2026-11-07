import { router } from 'expo-router';
import { useCallback, useState } from 'react';

import { useHistoryStore } from '../store/useHistoryStore';
import { useRoutineStore } from '../store/useRoutineStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { getFriendlyErrorMessage } from '../utils/errorMapper';
import { getNextSplitDay } from '../utils/nextSplitDay';

/**
 * Empezar a entrenar: un día concreto (`start`) o el que toca según el historial (`startSuggested`,
 * lo usa el botón central "Entrenar" de la barra). Si ya hay una sesión en curso, solo navega a ella.
 */
export function useStartTraining() {
  const startWorkout = useWorkoutStore((s) => s.startWorkoutFromRoutineDay);
  const isStarting = useWorkoutStore((s) => s.isLoading);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(
    async (dayId: string) => {
      setError(null);
      try {
        await startWorkout(dayId, { warmup: useSettingsStore.getState().warmupEnabled });
        router.push('/workout');
      } catch (e) {
        setError(getFriendlyErrorMessage(e));
      }
    },
    [startWorkout],
  );

  const startSuggested = useCallback(async () => {
    if (useWorkoutStore.getState().activeWorkout) {
      router.push('/workout');
      return;
    }
    let split = useRoutineStore.getState().activeSplit;
    if (!split) {
      await useRoutineStore.getState().loadActiveSplit();
      split = useRoutineStore.getState().activeSplit;
    }
    const lastDayId = useHistoryStore.getState().workouts[0]?.splitDayId ?? null;
    const day = split ? getNextSplitDay(split.days, lastDayId) : null;
    if (!day || day.exercises.length === 0) {
      // Sin rutina activa (o con el día vacío) no hay qué empezar: lleva a Rutinas.
      router.push('/routines');
      return;
    }
    await start(day.id);
  }, [start]);

  return { start, startSuggested, isStarting, error };
}
