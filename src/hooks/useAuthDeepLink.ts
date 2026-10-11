import * as Linking from 'expo-linking';
import { useEffect } from 'react';

import { isSupabaseConfigured } from '../services/supabase';
import { useAuthStore } from '../store/useAuthStore';
import { createLogger } from '../utils/logger';

const log = createLogger('auth');

/** Cada link se procesa una sola vez (el token del email es de un solo uso). */
const handledUrls = new Set<string>();

const AUTH_PARAMS = /[#?&](access_token|error_code|error)=/;

function handleUrl(url: string | null): void {
  if (!url || handledUrls.has(url) || !AUTH_PARAMS.test(url)) return;
  handledUrls.add(url);
  log.info('Link de autenticación recibido');
  // Los errores (link vencido, sin conexión) quedan en authError y se ven en la pantalla Cuenta.
  void useAuthStore.getState().signInWithEmailLink(url).catch(() => undefined);
}

/**
 * Si la app se abrió desde el link de confirmación del email (`overloadfit://account#access_token=...`),
 * inicia sesión con esa sesión. `+native-intent` ya manda la navegación a la pantalla Cuenta.
 * Cubre los dos casos: app cerrada (URL inicial) y app abierta (evento `url`).
 * Espera a que la app esté lista para que la migración de datos locales encuentre la DB abierta.
 */
export function useAuthDeepLink(enabled: boolean): void {
  useEffect(() => {
    if (!enabled || !isSupabaseConfigured) return;
    void Linking.getInitialURL().then(handleUrl);
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));
    return () => subscription.remove();
  }, [enabled]);
}
