import { create } from 'zustand';

import { getRepositories } from '../db/repositories';
import type { UUID, WorkoutDetail } from '../types/types';
import { requireUserId } from './useAuthStore';
import { createRequestGuard, toErrorMessage } from './storeUtils';

const PAGE_SIZE = 20;

interface HistoryState {
  workouts: WorkoutDetail[];
  isLoading: boolean;
  isLoadingMore: boolean;
  hasMore: boolean;
  error: string | null;

  /** Recarga desde la primera página (pull-to-refresh, al volver a la pantalla). */
  refresh: () => Promise<void>;
  /** Siguiente página (scroll infinito). No hace nada si ya se está cargando o no hay más. */
  loadMore: () => Promise<void>;
  /** Borra una sesión del historial (se sincroniza como borrado). */
  deleteWorkout: (workoutId: UUID) => Promise<void>;
  /** Borra todo el historial. La sesión en curso no se toca. */
  deleteAllWorkouts: () => Promise<void>;
}

const loads = createRequestGuard();

export const useHistoryStore = create<HistoryState>()((set, get) => ({
  workouts: [],
  isLoading: false,
  isLoadingMore: false,
  hasMore: true,
  error: null,

  refresh: async () => {
    const request = loads.next();
    set({ isLoading: true, error: null });
    try {
      const { workouts: repo } = await getRepositories();
      const page = await repo.getWorkoutLogs(requireUserId(), PAGE_SIZE, 0);
      if (loads.isLatest(request)) {
        set({ workouts: page, hasMore: page.length === PAGE_SIZE, isLoading: false, isLoadingMore: false });
      }
    } catch (error) {
      if (loads.isLatest(request)) set({ isLoading: false, error: toErrorMessage(error) });
    }
  },

  loadMore: async () => {
    const { isLoading, isLoadingMore, hasMore, workouts } = get();
    if (isLoading || isLoadingMore || !hasMore) return;

    const request = loads.next();
    set({ isLoadingMore: true, error: null });
    try {
      const { workouts: repo } = await getRepositories();
      const page = await repo.getWorkoutLogs(requireUserId(), PAGE_SIZE, workouts.length);
      if (loads.isLatest(request)) {
        set((state) => ({
          workouts: [...state.workouts, ...page],
          hasMore: page.length === PAGE_SIZE,
          isLoadingMore: false,
        }));
      }
    } catch (error) {
      if (loads.isLatest(request)) set({ isLoadingMore: false, error: toErrorMessage(error) });
    }
  },

  deleteWorkout: async (workoutId) => {
    set({ error: null });
    try {
      const { workouts: repo } = await getRepositories();
      await repo.softDeleteWorkout(workoutId, requireUserId());
      // Invalida cargas en vuelo que todavía incluirían la sesión borrada.
      loads.next();
      set((state) => ({ workouts: state.workouts.filter((w) => w.id !== workoutId) }));
    } catch (error) {
      set({ error: toErrorMessage(error) });
      throw error;
    }
  },

  deleteAllWorkouts: async () => {
    set({ error: null });
    try {
      const { workouts: repo } = await getRepositories();
      await repo.softDeleteAllWorkouts(requireUserId());
      loads.next();
      set({ workouts: [], hasMore: false, isLoading: false, isLoadingMore: false });
    } catch (error) {
      set({ error: toErrorMessage(error) });
      throw error;
    }
  },
}));
