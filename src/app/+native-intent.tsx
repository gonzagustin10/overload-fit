/**
 * Reescribe los deep links antes de que Expo Router los resuelva.
 * El link de confirmación del email de Supabase llega con tokens o errores en el fragmento y su ruta
 * depende de la configuración del proyecto (Site URL / Redirect URLs): siempre se manda a Cuenta.
 * El inicio de sesión con esos tokens lo hace `useAuthDeepLink`, que lee la URL original.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    if (/[#?&](access_token|refresh_token|error_code|error)=/.test(path)) return '/account';
    return path;
  } catch {
    // Nunca lanzar acá: la app no podría abrir.
    return '/';
  }
}
