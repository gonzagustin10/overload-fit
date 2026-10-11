import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { UUID } from '../types/types';

export interface AuthUser {
  id: UUID;
  email: string | null;
  displayName: string | null;
}

interface AuthState {
  user: AuthUser | null;
  /** Derivado de `user`, expuesto aparte para selectores simples. */
  currentUserId: UUID | null;
  /** false hasta que se restauró la sesión desde AsyncStorage. */
  hasHydrated: boolean;

  setUser: (user: AuthUser) => void;
  clearSession: () => void;
}

/**
 * Sesión del usuario actual. Se persiste en AsyncStorage para que, al reabrir la app
 * sin conexión, se sepa de quién son los datos locales (y se pueda retomar una sesión).
 * Cuando se integre Supabase Auth, `setUser` se llamará desde el listener de sesión.
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      currentUserId: null,
      hasHydrated: false,

      setUser: (user) => set({ user, currentUserId: user.id }),
      clearSession: () => set({ user: null, currentUserId: null }),
    }),
    {
      name: 'overload-fit/auth',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ user, currentUserId }) => ({ user, currentUserId }),
      onRehydrateStorage: () => () => useAuthStore.setState({ hasHydrated: true }),
    },
  ),
);

/** Para usar dentro de acciones de otros stores. Lanza si no hay sesión. */
export function requireUserId(): UUID {
  const userId = useAuthStore.getState().currentUserId;
  if (!userId) throw new Error('No hay un usuario activo.');
  return userId;
}
