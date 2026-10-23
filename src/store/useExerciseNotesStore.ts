import { create } from 'zustand';

import { getRepositories } from '../db/repositories';
import type { UUID } from '../types/types';
import { createLogger } from '../utils/logger';
import { requireUserId, useAuthStore } from './useAuthStore';

const log = createLogger('workout');

interface ExerciseNotesState {
  /** Texto de la nota por id de ejercicio (solo los que tienen nota). */
  notes: Record<UUID, string>;
  /** Carga las notas del usuario actual (al arrancar, al cambiar de usuario y tras el sync). */
  load: () => Promise<void>;
  /** Guarda la nota (vacía la borra). Lanza si falla. */
  save: (exerciseId: UUID, text: string) => Promise<void>;
}

export const useExerciseNotesStore = create<ExerciseNotesState>()((set) => ({
  notes: {},

  load: async () => {
    const userId = useAuthStore.getState().currentUserId;
    if (!userId) return;
    try {
      const { exerciseNotes } = await getRepositories();
      const all = await exerciseNotes.getAll(userId);
      set({ notes: Object.fromEntries(Object.entries(all).map(([id, n]) => [id, n.note])) });
    } catch (error) {
      log.warn('No se pudieron cargar las notas de ejercicios:', error);
    }
  },

  save: async (exerciseId, text) => {
    const { exerciseNotes } = await getRepositories();
    const saved = await exerciseNotes.save(requireUserId(), exerciseId, text);
    set((state) => {
      const notes = { ...state.notes };
      if (saved) notes[exerciseId] = saved.note;
      else delete notes[exerciseId];
      return { notes };
    });
  },
}));
