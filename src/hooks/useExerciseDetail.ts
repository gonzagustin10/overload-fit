import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';

import { getRepositories } from '../db/repositories';
import { requireUserId } from '../store/useAuthStore';
import { toErrorMessage } from '../store/storeUtils';
import { useExerciseNotesStore } from '../store/useExerciseNotesStore';
import type { Exercise, ExerciseHistoryEntry, ExerciseNote, GripSelection, UUID } from '../types/types';
import { applyGripFilter, defaultGripFilter, distinctGrips, type GripFilter } from '../utils/gripFilter';
import { computePersonalRecords, type PersonalRecords, type RecordSet } from '../utils/personalRecords';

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

/** Lo que se carga de la base, sin filtrar por agarre. */
interface LoadedDetail {
  exercise: Exercise;
  recordSets: RecordSet[];
  history: ExerciseHistoryEntry[];
  note: ExerciseNote | null;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'not_found' }
  | { status: 'ready'; loaded: LoadedDetail };

/**
 * Datos de la ficha de un ejercicio. Se recarga al volver a la pantalla (p. ej. tras entrenar).
 * Los récords, el gráfico y el historial se calculan por agarre: `grips` lista los usados y
 * `gripFilter` el elegido (por defecto, el último usado si hay más de uno).
 */
export function useExerciseDetail(exerciseId: UUID) {
  const [loadState, setLoadState] = useState<LoadState>({ status: 'loading' });
  const [selectedFilter, setSelectedFilter] = useState<GripFilter | null>(null);

  const load = useCallback(async () => {
    try {
      const userId = requireUserId();
      const repos = await getRepositories();
      const exercise = await repos.exercises.getById(exerciseId);
      if (!exercise) {
        setLoadState({ status: 'not_found' });
        return;
      }
      const [recordSets, history, note] = await Promise.all([
        repos.workouts.getRecordSets(exerciseId, userId),
        repos.workouts.getHistoryByExercise(exerciseId, userId, HISTORY_LIMIT),
        repos.exerciseNotes.get(userId, exerciseId),
      ]);
      setLoadState({ status: 'ready', loaded: { exercise, recordSets, history, note } });
    } catch (error) {
      setLoadState({ status: 'error', message: toErrorMessage(error) });
    }
  }, [exerciseId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const grips = useMemo<GripSelection[]>(
    () => (loadState.status === 'ready' ? distinctGrips(loadState.loaded.history) : []),
    [loadState],
  );
  const gripFilter: GripFilter = selectedFilter ?? defaultGripFilter(grips);

  const state = useMemo<ExerciseDetailState>(() => {
    if (loadState.status !== 'ready') return loadState;
    const { exercise, recordSets, history, note } = loadState.loaded;
    const filtered = applyGripFilter(history, recordSets, gripFilter);
    return {
      status: 'ready',
      data: { exercise, records: computePersonalRecords(filtered.recordSets), history: filtered.history, note },
    };
  }, [loadState, gripFilter]);

  /** Guarda la nota (vacía la borra). Lanza si falla, para que la UI muestre el error. */
  const saveNote = useCallback(
    async (text: string) => {
      await useExerciseNotesStore.getState().save(exerciseId, text);
      const { exerciseNotes } = await getRepositories();
      const note = await exerciseNotes.get(requireUserId(), exerciseId);
      setLoadState((current) =>
        current.status === 'ready' ? { status: 'ready', loaded: { ...current.loaded, note } } : current,
      );
    },
    [exerciseId],
  );

  return { state, reload: load, saveNote, grips, gripFilter, setGripFilter: setSelectedFilter };
}
