import type { SupabaseClient } from '@supabase/supabase-js';

import * as Linking from 'expo-linking';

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
  /** Vuelve a mandar el email de confirmación de una cuenta sin confirmar. */
  resendConfirmation: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Usuario de la sesión guardada (refresca el token si hace falta), o null. */
  getCurrentUser: () => Promise<RemoteUser | null>;
  /**
   * 'missing': no hay sesión (se cerró o venció y no se pudo renovar).
   * 'unknown': no se pudo saber (p. ej. sin conexión); no hay que tratarlo como sesión vencida.
   */
  getSessionState: () => Promise<'valid' | 'missing' | 'unknown'>;
  /**
   * Inicia sesión con el link de confirmación del email (deep link a la app).
   * Devuelve null si la URL no trae tokens de Supabase.
   */
  createSessionFromUrl: (url: string) => Promise<RemoteUser | null>;
}

export interface AuthServiceOptions {
  /** A dónde vuelve el link del email de confirmación (p. ej. `overloadfit://account`). */
  emailRedirectTo?: string;
}

export interface AuthLinkParams {
  accessToken: string | null;
  refreshToken: string | null;
  error: string | null;
}

/**
 * Lee los parámetros que Supabase agrega al redirigir: con el flujo implícito vienen en el
 * fragmento (`#access_token=...`); los errores pueden venir en el fragmento o en la query.
 */
export function parseAuthLinkParams(url: string): AuthLinkParams {
  const [beforeHash = '', fragment = ''] = url.split('#', 2);
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
  const params = new URLSearchParams(query);
  new URLSearchParams(fragment).forEach((value, key) => params.set(key, value));
  return {
    accessToken: params.get('access_token'),
    refreshToken: params.get('refresh_token'),
    error: params.get('error_code') ?? params.get('error'),
  };
}

/** Lee `sub` y `exp` del JWT sin verificarlo (solo para decidir si vale la pena usarlo). */
export function decodeJwtClaims(token: string): { sub: string | null; exp: number | null } {
  try {
    const payload = token.split('.')[1] ?? '';
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '='));
    const claims = JSON.parse(json) as { sub?: unknown; exp?: unknown };
    return {
      sub: typeof claims.sub === 'string' ? claims.sub : null,
      exp: typeof claims.exp === 'number' ? claims.exp : null,
    };
  } catch {
    return { sub: null, exp: null };
  }
}

export const EXPIRED_LINK_MESSAGE = 'El link expiró o ya se usó. Si ya confirmaste tu email, iniciá sesión.';

/** Traduce los errores más comunes de Supabase Auth a mensajes para la UI. */
export function toAuthErrorMessage(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials')) return 'Email o contraseña incorrectos.';
  if (m.includes('email not confirmed')) return 'Confirmá tu email antes de iniciar sesión.';
  if (m.includes('already registered') || m.includes('already been registered')) {
    return 'Ya existe una cuenta con ese email.';
  }
  if (m.includes('password') && m.includes('at least')) return 'La contraseña es demasiado corta.';
  if (m.includes('otp_expired') || m.includes('invalid or has expired')) {
    return EXPIRED_LINK_MESSAGE;
  }
  if (m.includes('rate limit')) return 'Se enviaron demasiados emails. Esperá unos minutos y probá de nuevo.';
  if (m.includes('network') || m.includes('fetch')) return 'Sin conexión. Probá de nuevo cuando tengas internet.';
  return message;
}

export const ALREADY_REGISTERED_MESSAGE = 'Ya existe una cuenta con ese email. Iniciá sesión.';

export function createSupabaseAuthService(client: SupabaseClient, options: AuthServiceOptions = {}): AuthService {
  return {
    signIn: async (email, password) => {
      const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw new Error(toAuthErrorMessage(error.message));
      return { id: data.user.id, email: data.user.email ?? null };
    },

    signUp: async (email, password) => {
      const { data, error } = await client.auth.signUp({
        email: email.trim(),
        password,
        options: options.emailRedirectTo ? { emailRedirectTo: options.emailRedirectTo } : undefined,
      });
      if (error) throw new Error(toAuthErrorMessage(error.message));
      if (!data.user) throw new Error('No se pudo crear la cuenta.');
      // Con confirmación de email activa, Supabase no da error si el email ya existe (para no
      // revelar qué emails están registrados): devuelve un usuario sin identidades y no manda mail.
      if (!data.session && data.user.identities?.length === 0) throw new Error(ALREADY_REGISTERED_MESSAGE);
      return data.session
        ? { status: 'signed_in', user: { id: data.user.id, email: data.user.email ?? null } }
        : { status: 'confirmation_required', email: email.trim() };
    },

    resendConfirmation: async (email) => {
      const { error } = await client.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: options.emailRedirectTo ? { emailRedirectTo: options.emailRedirectTo } : undefined,
      });
      if (error) throw new Error(toAuthErrorMessage(error.message));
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

    getSessionState: async () => {
      const { data, error } = await client.auth.getSession();
      if (data.session) return 'valid';
      return error ? 'unknown' : 'missing';
    },

    createSessionFromUrl: async (url) => {
      const { accessToken, refreshToken, error: linkError } = parseAuthLinkParams(url);
      if (linkError) throw new Error(toAuthErrorMessage(linkError));
      if (!accessToken || !refreshToken) return null;

      // Android puede volver a entregar el link con el que se abrió la app (p. ej. al reabrirla
      // desde recientes). Ese link ya se usó: con su token vencido, setSession intenta renovarlo,
      // falla y Supabase BORRA la sesión actual. Por eso un link vencido o de la sesión actual se ignora.
      const { sub, exp } = decodeJwtClaims(accessToken);
      const { data: current } = await client.auth.getSession();
      if (current.session && (sub === null || current.session.user.id === sub)) return null;
      if (exp !== null && exp * 1000 <= Date.now()) {
        if (current.session) return null;
        throw new Error(EXPIRED_LINK_MESSAGE);
      }

      const { data, error } = await client.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
      if (error) throw new Error(toAuthErrorMessage(error.message));
      if (!data.user) return null;
      return { id: data.user.id, email: data.user.email ?? null };
    },
  };
}

let defaultService: AuthService | null | undefined;

/** Servicio sobre Supabase Auth, o null si Supabase no está configurado. */
export function getAuthService(): AuthService | null {
  if (defaultService === undefined) {
    const client = getSupabase();
    // En un development/production build: `overloadfit://account` (el scheme de app.json).
    defaultService = client ? createSupabaseAuthService(client, { emailRedirectTo: Linking.createURL('account') }) : null;
  }
  return defaultService;
}
