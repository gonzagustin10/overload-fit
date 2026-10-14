import { createLogger } from './logger';

const log = createLogger('app');

export const FRIENDLY_MESSAGES = {
  network: 'No se pudo conectar con el servidor. Revisa tu conexión a internet o intenta nuevamente en unos momentos.',
  conflict: 'Ya existe un registro con estos datos o hubo un conflicto al guardar.',
  auth: 'Tu sesión ha expirado o las credenciales no son válidas. Por favor, inicia sesión otra vez.',
  localDb: 'Ocurrió un problema al guardar los cambios en el dispositivo. Intenta nuevamente.',
  generic: 'Algo no salió como esperábamos. Por favor, reintenta en unos instantes.',
} as const;

// Orden importa: el primero que coincide gana (conflicto antes que SQLite, porque
// SQLITE_CONSTRAINT_UNIQUE es a la vez una restricción local y un duplicado).
const RULES: readonly (readonly [RegExp, string])[] = [
  [/network request failed|failed to fetch|fetch failed|timed? ?out|timeout|econn|enotfound|offline|no internet|\b(502|503|504)\b/i, FRIENDLY_MESSAGES.network],
  [/unique constraint|duplicate key|constraint_unique|constraint_primarykey|\b23505\b|\b409\b|conflict/i, FRIENDLY_MESSAGES.conflict],
  [/jwt|refresh token|not authenticated|not authorized|invalid login|invalid credentials|session (expired|missing)|\b(401|403)\b|\bPGRST30\d\b/i, FRIENDLY_MESSAGES.auth],
  [/sqlite|foreign key|database is locked|no such (table|column)|nativedatabase|constraint failed/i, FRIENDLY_MESSAGES.localDb],
  [/could not find (the )?(table|function|column)|schema cache|pgrst\d*|postgres|relation ".*" does not exist/i, FRIENDLY_MESSAGES.generic],
];

/** Texto crudo de lo que haya llegado: Error, string o el objeto plano de Supabase ({ message, code, status }). */
function rawText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  if (typeof error === 'object' && error !== null) {
    const { message, code, status } = error as Record<string, unknown>;
    return [message, code, status].filter((v) => typeof v === 'string' || typeof v === 'number').join(' ');
  }
  return '';
}

/**
 * Mensaje apto para la UI a partir de cualquier error. El detalle técnico va solo a
 * `console.error` (vía logger). Los errores de la propia app (validaciones como
 * "El peso no puede ser negativo.") no coinciden con ninguna regla y se muestran tal cual;
 * todo lo demás (objetos, vacíos, desconocidos) cae al mensaje genérico.
 */
export function getFriendlyErrorMessage(error: unknown): string {
  const text = rawText(error);
  log.error('Error técnico:', error);

  for (const [pattern, message] of RULES) if (pattern.test(text)) return message;
  // shortcut: un Error sin coincidencia se asume mensaje propio de la app; si aparece un error técnico nuevo, agregarle una regla.
  if (error instanceof Error && text.trim().length > 0) return text;
  return FRIENDLY_MESSAGES.generic;
}
