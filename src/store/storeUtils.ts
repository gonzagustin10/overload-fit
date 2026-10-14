import { getFriendlyErrorMessage } from '../utils/errorMapper';

/** Mensaje legible para mostrar en la UI a partir de cualquier error (el detalle técnico va al log). */
export const toErrorMessage = getFriendlyErrorMessage;

/**
 * Descarta respuestas viejas cuando se disparan cargas superpuestas
 * (ej. el usuario cambia de filtro antes de que termine la consulta anterior).
 */
export function createRequestGuard() {
  let latest = 0;
  return {
    next: (): number => ++latest,
    isLatest: (id: number): boolean => id === latest,
  };
}
