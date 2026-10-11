import type { SplitDay, UUID } from '../types/types';

/**
 * Próximo día a entrenar dentro del split: el siguiente al último entrenado, en ciclo.
 * Si el último entrenamiento no fue de este split (o no hay ninguno), arranca por el primero.
 */
export function getNextSplitDay<T extends Pick<SplitDay, 'id' | 'dayOrder'>>(
  days: readonly T[],
  lastTrainedDayId: UUID | null,
): T | null {
  const ordered = [...days].sort((a, b) => a.dayOrder - b.dayOrder);
  const lastIndex = ordered.findIndex((d) => d.id === lastTrainedDayId);
  return ordered[lastIndex === -1 ? 0 : (lastIndex + 1) % ordered.length] ?? null;
}
