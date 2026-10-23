import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getLocalSyncDao } from '../db/sync/LocalSyncDao';
import { getAuthService, type RemoteUser } from '../services/authService';
import { getRemoteStore, getSyncService } from '../services/syncService';
import type { UUID } from '../types/types';
import { createLogger } from '../utils/logger';
import { generateId } from '../utils/uuid';
import { toErrorMessage } from './storeUtils';

const log = createLogger('auth');

export interface AuthUser {
  id: UUID;
  email: string | null;
  displayName: string | null;
  /** true → perfil local sin cuenta (UUID generado en el dispositivo, sin sync). */
  isLocal: boolean;
}

interface AuthState {
  user: AuthUser | null;
  /** Derivado de `user`, expuesto aparte para selectores simples. */
  currentUserId: UUID | null;
  /** false hasta que se restauró la sesión desde AsyncStorage. */
  hasHydrated: boolean;
  isAuthenticating: boolean;
  authError: string | null;
  /** Email registrado que todavía tiene que confirmarse. */
  pendingConfirmationEmail: string | null;
  /** Cuándo se mandó el último email de confirmación (epoch ms), para el tiempo de espera. */
  confirmationSentAt: number | null;
  /** Mensaje de éxito tras iniciar sesión (se muestra una vez en la pantalla Cuenta). */
  loginNotice: string | null;
  dismissLoginNotice: () => void;
  /** Email de la cuenta cuya sesión venció: la pantalla Cuenta pide volver a entrar. */
  expiredSessionEmail: string | null;

  setUser: (user: AuthUser) => void;
  clearSession: () => void;
  /** Crea un perfil local si no hay usuario (la app funciona sin cuenta). */
  ensureLocalUser: () => AuthUser;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<'signed_in' | 'confirmation_required'>;
  /** Reenvía el email de confirmación a `pendingConfirmationEmail`. */
  resendConfirmation: () => Promise<void>;
  /** Intenta sincronizar, cierra la sesión y deja un perfil local nuevo y vacío. */
  signOut: () => Promise<void>;
  /** Link de confirmación del email: si trae una sesión, inicia sesión. Devuelve si lo hizo. */
  signInWithEmailLink: (url: string) => Promise<boolean>;
  /** Al abrir la app: si Supabase tiene una sesión guardada, la adopta; si venció, lo avisa. */
  restoreRemoteSession: () => Promise<void>;
  /**
   * Supabase ya no tiene sesión (se cerró o venció) pero la app seguía como "con cuenta".
   * Los datos quedan en el teléfono como perfil local con el mismo id: al volver a entrar con
   * esa cuenta siguen sincronizando; si entra con otra, pasan a esa (como cualquier perfil local).
   * Devuelve true si había sesión de cuenta que marcar como vencida.
   */
  handleSessionExpired: () => boolean;
}

const newLocalUser = (): AuthUser => ({ id: generateId(), email: null, displayName: null, isLocal: true });

function requireAuthService() {
  const service = getAuthService();
  if (!service) throw new Error('La sincronización no está configurada en esta versión de la app.');
  return service;
}

/**
 * Sesión del usuario actual. Se persiste en AsyncStorage para que, al reabrir la app
 * sin conexión, se sepa de quién son los datos locales (y se pueda retomar una sesión).
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => {
      /**
       * Adopta la cuenta real. Si venía usando un perfil local, sus datos pasan a la cuenta
       * (migración anon → usuario) y quedan pendientes de subir.
       */
      const completeLogin = async (remote: RemoteUser, notice: string | null): Promise<void> => {
        const current = get().user;
        if (current?.isLocal && current.id !== remote.id) {
          // Si no se puede saber, se asume que sí hay rutina activa: es lo más seguro
          // para no chocar con "una sola rutina activa por usuario" en Supabase.
          const hasActiveSplit = await (getRemoteStore()?.hasActiveSplit(remote.id) ?? Promise.resolve(true)).catch(
            () => true,
          );
          // Ante la duda se conserva el perfil local: lo peor es pisar el de la nube con el
          // mismo tipo de datos, nunca perder lo que el usuario acaba de cargar.
          const hasProfile = await (getRemoteStore()?.hasProfile(remote.id) ?? Promise.resolve(false)).catch(
            () => false,
          );
          log.info(
            `Migrando datos del perfil local ${current.id} → cuenta ${remote.id}` +
              (hasActiveSplit ? ' (rutinas migradas quedan inactivas)' : ''),
          );
          const dao = await getLocalSyncDao();
          await dao.reassignOwner(current.id, remote.id, {
            deactivateSplits: hasActiveSplit,
            keepRemoteProfile: hasProfile,
          });
        }
        log.info(`Sesión iniciada: ${remote.email ?? remote.id}`);
        set({
          user: { id: remote.id, email: remote.email, displayName: null, isLocal: false },
          currentUserId: remote.id,
          pendingConfirmationEmail: null,
          confirmationSentAt: null,
          loginNotice: notice,
          expiredSessionEmail: null,
        });
      };

      const withAuth = async <T>(task: () => Promise<T>): Promise<T> => {
        set({ isAuthenticating: true, authError: null });
        try {
          return await task();
        } catch (error) {
          log.warn('Error de autenticación:', toErrorMessage(error));
          set({ authError: toErrorMessage(error) });
          throw error;
        } finally {
          set({ isAuthenticating: false });
        }
      };

      return {
        user: null,
        currentUserId: null,
        hasHydrated: false,
        isAuthenticating: false,
        authError: null,
        pendingConfirmationEmail: null,
        confirmationSentAt: null,
        loginNotice: null,
        expiredSessionEmail: null,

        dismissLoginNotice: () => set({ loginNotice: null }),
        setUser: (user) => set({ user, currentUserId: user.id }),
        clearSession: () => set({ user: null, currentUserId: null }),

        ensureLocalUser: () => {
          const existing = get().user;
          if (existing) return existing;
          const user = newLocalUser();
          set({ user, currentUserId: user.id });
          return user;
        },

        signIn: (email, password) =>
          withAuth(async () => {
            await completeLogin(await requireAuthService().signIn(email, password), 'Sesión iniciada.');
          }),

        signUp: (email, password) =>
          withAuth(async () => {
            const result = await requireAuthService().signUp(email, password);
            if (result.status === 'confirmation_required') {
              set({ pendingConfirmationEmail: result.email, confirmationSentAt: Date.now() });
              return 'confirmation_required' as const;
            }
            await completeLogin(result.user, 'Cuenta creada. Sesión iniciada.');
            return 'signed_in' as const;
          }),

        resendConfirmation: () =>
          withAuth(async () => {
            const email = get().pendingConfirmationEmail;
            if (!email) throw new Error('No hay un registro pendiente de confirmar.');
            await requireAuthService().resendConfirmation(email);
            set({ confirmationSentAt: Date.now() });
          }),

        signInWithEmailLink: (url) =>
          withAuth(async () => {
            const remote = await requireAuthService().createSessionFromUrl(url);
            if (!remote) return false;
            await completeLogin(remote, 'Email confirmado. Sesión iniciada.');
            return true;
          }),

        signOut: () =>
          withAuth(async () => {
            const user = get().user;
            if (!user || user.isLocal) return;
            // Último intento de subir lo pendiente; si falla, queda guardado y sube al volver a entrar.
            await getSyncService()?.syncNow(user.id).catch(() => undefined);
            await requireAuthService().signOut();
            const local = newLocalUser();
            set({ user: local, currentUserId: local.id, loginNotice: null });
            log.info('Sesión cerrada; nuevo perfil local', local.id);
          }),

        restoreRemoteSession: async () => {
          const service = getAuthService();
          if (!service) return;
          const remote = await service.getCurrentUser().catch(() => null);
          // Sesión restaurada al abrir la app: no hace falta avisar.
          if (remote && get().user?.id !== remote.id) await completeLogin(remote, null);
          if (!remote && get().user?.isLocal === false) {
            const state = await service.getSessionState().catch(() => 'unknown' as const);
            if (state === 'missing') get().handleSessionExpired();
          }
        },

        handleSessionExpired: () => {
          const user = get().user;
          if (!user || user.isLocal) return false;
          log.warn(`La sesión de ${user.email ?? user.id} venció; queda como perfil local hasta volver a entrar`);
          set({ user: { ...user, isLocal: true }, expiredSessionEmail: user.email, loginNotice: null });
          return true;
        },
      };
    },
    {
      name: 'overload-fit/auth',
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ user, currentUserId }) => ({ user, currentUserId }),
      // v0 no tenía cuentas: todo usuario guardado era un perfil local.
      migrate: (persisted, version) => {
        const state = persisted as { user: Omit<AuthUser, 'isLocal'> | null; currentUserId: UUID | null };
        if (version === 0 && state.user) return { ...state, user: { ...state.user, isLocal: true } };
        return state;
      },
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
