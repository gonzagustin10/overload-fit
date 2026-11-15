import { GRIP_TYPES, GRIP_WIDTHS, type GripSelection, type GripType, type GripWidth } from '../types/types';
import { GRIP_TYPE_LABELS, GRIP_WIDTH_LABELS } from './labels';

/** Sin agarre especificado: lo que tienen las series anteriores a esta función. */
export const NO_GRIP: GripSelection = { grip: null, gripWidth: null };

const TYPE_SET: ReadonlySet<string> = new Set(GRIP_TYPES);
const WIDTH_SET: ReadonlySet<string> = new Set(GRIP_WIDTHS);

/** Tolera valores desconocidos (p. ej. de una versión más nueva de la app) tratándolos como "sin especificar". */
export const toGripType = (value: unknown): GripType | null =>
  typeof value === 'string' && TYPE_SET.has(value) ? (value as GripType) : null;

export const toGripWidth = (value: unknown): GripWidth | null =>
  typeof value === 'string' && WIDTH_SET.has(value) ? (value as GripWidth) : null;

type MaybeGrip = Partial<GripSelection> | null | undefined;

/** Normaliza cualquier objeto con campos de agarre opcionales a una selección completa. */
export const toGripSelection = (value: MaybeGrip): GripSelection => ({
  grip: value?.grip ?? null,
  gripWidth: value?.gripWidth ?? null,
});

export const sameGrip = (a: MaybeGrip, b: MaybeGrip): boolean =>
  (a?.grip ?? null) === (b?.grip ?? null) && (a?.gripWidth ?? null) === (b?.gripWidth ?? null);

export const hasGrip = (value: MaybeGrip): boolean => (value?.grip ?? null) !== null || (value?.gripWidth ?? null) !== null;

/**
 * Texto corto del agarre: "Supino · Ancho", "Ancho", "Prono". null si no hay agarre especificado.
 */
export function describeGrip(value: MaybeGrip): string | null {
  const parts = [
    value?.grip ? GRIP_TYPE_LABELS[value.grip] : null,
    value?.gripWidth ? GRIP_WIDTH_LABELS[value.gripWidth] : null,
  ].filter((part): part is string => part !== null);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** Las series que se hicieron con el mismo agarre que `selection` (para récords y comparaciones). */
export const filterByGrip = <T extends Partial<GripSelection>>(sets: readonly T[], selection: MaybeGrip): T[] =>
  sets.filter((set) => sameGrip(set, selection));

/** Agrupa series por agarre (ver `gripKey`), conservando el orden de aparición. */
export function groupByGrip<T extends Partial<GripSelection>>(sets: readonly T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const set of sets) {
    const key = gripKey(set);
    const group = groups.get(key);
    if (group) group.push(set);
    else groups.set(key, [set]);
  }
  return [...groups.values()];
}

/** Clave estable para agrupar series por agarre (p. ej. récords). "" = sin especificar. */
export const gripKey = (value: MaybeGrip): string => `${value?.grip ?? ''}|${value?.gripWidth ?? ''}`;
