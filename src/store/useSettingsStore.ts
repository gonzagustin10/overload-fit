import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Preferencias de ESTE dispositivo (no se sincronizan). Lo que es del usuario y tiene que
 * seguirlo entre teléfonos (unidades, descanso por defecto…) va en el perfil.
 */
interface SettingsState {
  /**
   * Ya pasó por el onboarding en este teléfono. Complementa `onboardingCompletedAt` del perfil:
   * al iniciar sesión el perfil local se reemplaza por el de la cuenta y, hasta que llega en el
   * sync, el onboarding no tiene que volver a aparecer.
   */
  onboardingDone: boolean;
  /** false hasta que se restauró desde AsyncStorage. */
  hasHydrated: boolean;
  markOnboardingDone: () => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      onboardingDone: false,
      hasHydrated: false,
      markOnboardingDone: () => set({ onboardingDone: true }),
    }),
    {
      name: 'device-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ onboardingDone }) => ({ onboardingDone }),
      onRehydrateStorage: () => () => useSettingsStore.setState({ hasHydrated: true }),
    },
  ),
);
