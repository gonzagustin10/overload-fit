import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { getRepositories } from '../db/repositories';
import { requireUserId } from '../store/useAuthStore';
import { toErrorMessage } from '../store/storeUtils';
import { useExerciseNotesStore } from '../store/useExerciseNotesStore';
import type { Exercise, ExerciseHistoryEntry, ExerciseNote, UUID } from '../types/types';
import { computePersonalRecords, type PersonalRecords } from '../utils/personalRecords';

/** Sesiones del ejercicio que se muestran en el historial y el gráfico. */
const HISTORY_LIMIT = 100;

export interface ExerciseDetail {
  exercise: Exercise;
  records: PersonalRecords;
  /** Más reciente primero. */
  history: ExerciseHistoryEntry[];
  note: ExerciseNote | null;
}

export type ExerciseDetailState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'not_found' }
  | { status: 'ready'; data: ExerciseDetail };

/** Datos de la ficha de un ejercicio. Se recarga al volver a la pantalla (p. ej. tras entrenar). */
export function useExerciseDetail(exerciseId: UUID) {
  const [state, setState] = useState<ExerciseDetailState>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const userId = requireUserId();
      const repos = await getRepositories();
      const exercise = await repos.exercises.getById(exerciseId);
      if (!exercise) {
        setState({ status: 'not_found' });
        return;
      }
      const [recordSets, history, note] = await Promise.all([
        repos.workouts.getRecordSets(exerciseId, userId),
        repos.workouts.getHistoryByExercise(exerciseId, userId, HISTORY_LIMIT),
        repos.exerciseNotes.get(userId, exerciseId),
      ]);
      setState({ status: 'ready', data: { exercise, records: computePersonalRecords(recordSets), history, note } });
    } catch (error) {
      setState({ status: 'error', message: toErrorMessage(error) });
    }
  }, [exerciseId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  /** Guarda la nota (vacía la borra). Lanza si falla, para que la UI muestre el error. */
  const saveNote = useCallback(
    async (text: string) => {
      await useExerciseNotesStore.getState().save(exerciseId, text);
      const { exerciseNotes } = await getRepositories();
      const note = await exerciseNotes.get(requireUserId(), exerciseId);
      setState((current) => (current.status === 'ready' ? { status: 'ready', data: { ...current.data, note } } : current));
    },
    [exerciseId],
  );

  return { state, reload: load, saveNote };
}
