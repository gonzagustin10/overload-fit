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
  /** Última elección de "Calentar" al iniciar un entrenamiento (se recuerda para la próxima). */
  warmupEnabled: boolean;
  /** Aviso a las 20 h del último día para no perder la racha. */
  streakReminders: boolean;
  /** false hasta que se restauró desde AsyncStorage. */
  hasHydrated: boolean;
  markOnboardingDone: () => void;
  setWarmupEnabled: (enabled: boolean) => void;
  setStreakReminders: (enabled: boolean) => void;
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      onboardingDone: false,
      warmupEnabled: false,
      streakReminders: true,
      hasHydrated: false,
      markOnboardingDone: () => set({ onboardingDone: true }),
      setWarmupEnabled: (warmupEnabled) => set({ warmupEnabled }),
      setStreakReminders: (streakReminders) => set({ streakReminders }),
    }),
    {
      name: 'device-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ onboardingDone, warmupEnabled, streakReminders }) => ({
        onboardingDone,
        warmupEnabled,
        streakReminders,
      }),
      onRehydrateStorage: () => () => useSettingsStore.setState({ hasHydrated: true }),
    },
  ),
);
