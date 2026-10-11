import type { SupabaseClient } from '@supabase/supabase-js';

import { getSupabase } from './supabase';

export interface RemoteUser {
  id: string;
  email: string | null;
}

export type SignUpResult =
  | { status: 'signed_in'; user: RemoteUser }
  /** El proyecto exige confirmar el email: no hay sesión hasta que el usuario lo haga. */
  | { status: 'confirmation_required'; email: string };

export interface AuthService {
  signIn: (email: string, password: string) => Promise<RemoteUser>;
  signUp: (email: string, password: string) => Promise<SignUpResult>;
  signOut: () => Promise<void>;
  /** Usuario de la sesión guardada (refresca el token si hace falta), o null. */
  getCurrentUser: () => Promise<RemoteUser | null>;
}

/** Traduce los errores más comunes de Supabase Auth a mensajes para la UI. */
export function toAuthErrorMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Confirmá tu email antes de iniciar sesión.';
  if (m.includes('already registered') || m.includes('already been registered')) {
    return 'Ya existe una cuenta con ese email.';
  }
  if (m.includes('password') && m.includes('at least')) return 'La contraseña es demasiado corta.';
  if (m.includes('network') || m.includes('fetch')) return 'Sin conexión. Probá de nuevo cuando tengas internet.';
  return message;
}

export function createSupabaseAuthService(client: SupabaseClient): AuthService {
  return {
    signIn: async (email, password) => {
      const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(toAuthErrorMessage(error.message));
      return { id: data.user.id, email: data.user.email ?? null };
    },

    signUp: async (email, password) => {
      const { data, error } = await client.auth.signUp({ email: email.trim(), password });
      if (error) throw new Error(toAuthErrorMessage(error.message));
      if (!data.user) throw new Error('No se pudo crear la cuenta.');
      return data.session
        ? { status: 'signed_in', user: { id: data.user.id, email: data.user.email ?? null } }
        : { status: 'confirmation_required', email: email.trim() };
    },

    signOut: async () => {
      // 'local': cierra la sesión en este dispositivo aunque no haya conexión.
      const { error } = await client.auth.signOut({ scope: 'local' });
      if (error) throw new Error(toAuthErrorMessage(error.message));
    },

    getCurrentUser: async () => {
      const { data, error } = await client.auth.getSession();
      if (error || !data.session) return null;
      return { id: data.session.user.id, email: data.session.user.email ?? null };
    },
  };
}

let defaultService: AuthService | null | undefined;

/** Servicio sobre Supabase Auth, o null si Supabase no está configurado. */
export function getAuthService(): AuthService | null {
  if (defaultService === undefined) {
    const client = getSupabase();
    defaultService = client ? createSupabaseAuthService(client) : null;
  }
  return defaultService;
}
