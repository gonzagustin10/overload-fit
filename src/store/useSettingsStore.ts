import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Preferencias de ESTE dispositivo (no se sincronizan): pantalla, sonido, avisos. Lo que es del
 * usuario y tiene que seguirlo entre teléfonos (unidades, descanso por defecto…) va en el perfil.
 */
export interface DeviceSettings {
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
  /** La pantalla no se apaga durante el entrenamiento. */
  keepScreenOn: boolean;
  /** Vibración cuando termina el descanso (con la app abierta). */
  restVibration: boolean;
  /** Avisos por voz: inicio y fin del descanso. */
  voiceCues: boolean;
  /** "¿Seguís entrenando?" tras un rato sin registrar series. */
  inactivityReminders: boolean;
  /** Días con recordatorio de entrenamiento: 0 = lunes … 6 = domingo. */
  reminderDays: number[];
  /** Hora del recordatorio, en minutos desde la medianoche (18:00 = 1080). */
  reminderMinutes: number;
  /** Nombre para el saludo y el perfil. Vacío = sin nombre. */
  displayName: string;
  /** Meta de sesiones por semana. 0 = sin meta definida (se usa la cantidad de días de la rutina activa). */
  weeklyGoal: number;
  /** Tema elegido: 'system' sigue al teléfono. */
  themePreference: ThemePreference;
  /** Altura en cm (dato de perfil, solo en este dispositivo). */
  heightCm: number | null;
  /** Objetivo de entrenamiento (dato de perfil, solo en este dispositivo). */
  trainingGoal: TrainingGoal | null;
  /** Fecha ISO del primer uso en este dispositivo ("Miembro desde"). */
  memberSince: string | null;
}

export type ThemePreference = 'system' | 'light' | 'dark';
export type TrainingGoal = 'strength' | 'hypertrophy' | 'general';

interface SettingsState extends DeviceSettings {
  /** false hasta que se restauró desde AsyncStorage. */
  hasHydrated: boolean;
  updateSettings: (changes: Partial<DeviceSettings>) => void;
  markOnboardingDone: () => void;
  setWarmupEnabled: (enabled: boolean) => void;
  setStreakReminders: (enabled: boolean) => void;
}

export const DEFAULT_DEVICE_SETTINGS: DeviceSettings = {
  onboardingDone: false,
  warmupEnabled: false,
  streakReminders: true,
  keepScreenOn: true,
  restVibration: true,
  voiceCues: false,
  inactivityReminders: true,
  reminderDays: [],
  reminderMinutes: 18 * 60,
  displayName: '',
  weeklyGoal: 0,
  themePreference: 'system',
  heightCm: null,
  trainingGoal: null,
  memberSince: null,
};

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_DEVICE_SETTINGS,
      hasHydrated: false,
      updateSettings: (changes) => set(changes),
      markOnboardingDone: () => set({ onboardingDone: true }),
      setWarmupEnabled: (warmupEnabled) => set({ warmupEnabled }),
      setStreakReminders: (streakReminders) => set({ streakReminders }),
    }),
    {
      name: 'device-settings',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state): DeviceSettings => ({
        onboardingDone: state.onboardingDone,
        warmupEnabled: state.warmupEnabled,
        streakReminders: state.streakReminders,
        keepScreenOn: state.keepScreenOn,
        restVibration: state.restVibration,
        voiceCues: state.voiceCues,
        inactivityReminders: state.inactivityReminders,
        reminderDays: state.reminderDays,
        reminderMinutes: state.reminderMinutes,
        displayName: state.displayName,
        weeklyGoal: state.weeklyGoal,
        themePreference: state.themePreference,
        heightCm: state.heightCm,
        trainingGoal: state.trainingGoal,
        memberSince: state.memberSince,
      }),
      onRehydrateStorage: () => (state: SettingsState | undefined) =>
        useSettingsStore.setState({
          hasHydrated: true,
          // Primer uso: queda registrado para mostrar "Miembro desde".
          memberSince: state?.memberSince ?? new Date().toISOString(),
        }),
    },
  ),
);
