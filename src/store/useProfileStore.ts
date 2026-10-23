import { create } from 'zustand';

import { getRepositories } from '../db/repositories';
import { defaultProfile } from '../db/repositories/ProfileRepository';
import type { BodyWeightLog, LocalDateString, UserProfile, UserProfileInput } from '../types/types';
import { nowISO, toLocalDate } from '../utils/dates';
import { requireUserId, useAuthStore } from './useAuthStore';
import { createRequestGuard, toErrorMessage } from './storeUtils';
import { useSettingsStore } from './useSettingsStore';

interface ProfileState {
  /** Siempre definido: si el usuario todavía no tiene fila, es el perfil por defecto. */
  profile: UserProfile;
  /** Registros de peso corporal, del más reciente al más antiguo. */
  bodyWeights: BodyWeightLog[];
  isLoaded: boolean;
  error: string | null;

  /** Carga el perfil y el peso del usuario actual (al arrancar, al cambiar de usuario y tras el sync). */
  load: () => Promise<void>;
  /** Si falla, deja `error` y relanza para que la UI reaccione. */
  updateProfile: (input: UserProfileInput) => Promise<void>;
  /** Guarda lo que cargó en el onboarding (o nada si lo salteó) y no lo vuelve a mostrar. */
  completeOnboarding: (input: UserProfileInput, bodyWeightKg?: number | null) => Promise<void>;
  logBodyWeight: (loggedOn: LocalDateString, weightKg: number) => Promise<void>;
  deleteBodyWeight: (loggedOn: LocalDateString) => Promise<void>;
}

const loads = createRequestGuard();

const currentUserIdOrNull = () => useAuthStore.getState().currentUserId;

export const useProfileStore = create<ProfileState>()((set, get) => {
  const reloadBodyWeights = async () => {
    const { bodyWeights } = await getRepositories();
    set({ bodyWeights: await bodyWeights.list(requireUserId()) });
  };

  const withError = async (task: () => Promise<void>) => {
    set({ error: null });
    try {
      await task();
    } catch (error) {
      set({ error: toErrorMessage(error) });
      throw error;
    }
  };

  return {
    profile: defaultProfile(''),
    bodyWeights: [],
    isLoaded: false,
    error: null,

    load: async () => {
      const userId = currentUserIdOrNull();
      if (!userId) return;
      const request = loads.next();
      try {
        const { profiles, bodyWeights } = await getRepositories();
        const [profile, weights] = await Promise.all([profiles.get(userId), bodyWeights.list(userId)]);
        if (!loads.isLatest(request)) return;
        set({ profile: profile ?? defaultProfile(userId), bodyWeights: weights, isLoaded: true, error: null });
      } catch (error) {
        if (loads.isLatest(request)) set({ isLoaded: true, error: toErrorMessage(error) });
      }
    },

    updateProfile: (input) =>
      withError(async () => {
        const { profiles } = await getRepositories();
        set({ profile: await profiles.update(requireUserId(), input) });
      }),

    completeOnboarding: (input, bodyWeightKg) =>
      withError(async () => {
        const userId = requireUserId();
        const { profiles, bodyWeights } = await getRepositories();
        if (bodyWeightKg != null) {
          await bodyWeights.log(userId, toLocalDate(), bodyWeightKg);
          await reloadBodyWeights();
        }
        set({ profile: await profiles.update(userId, { ...input, onboardingCompletedAt: nowISO() }) });
        useSettingsStore.getState().markOnboardingDone();
      }),

    logBodyWeight: (loggedOn, weightKg) =>
      withError(async () => {
        const { bodyWeights } = await getRepositories();
        await bodyWeights.log(requireUserId(), loggedOn, weightKg);
        await reloadBodyWeights();
      }),

    deleteBodyWeight: (loggedOn) =>
      withError(async () => {
        const { bodyWeights } = await getRepositories();
        await bodyWeights.deleteDay(requireUserId(), loggedOn);
        set({ bodyWeights: get().bodyWeights.filter((w) => w.loggedOn !== loggedOn) });
      }),
  };
});

/** El onboarding se muestra si ni el perfil ni este dispositivo lo registran como hecho. */
export const selectNeedsOnboarding = (profile: UserProfile, deviceDone: boolean): boolean =>
  profile.onboardingCompletedAt === null && !deviceDone;
