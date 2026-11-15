import { GRIP_TYPES, GRIP_WIDTHS, type Exercise, type GripSelection, type GripType, type GripWidth } from '../types/types';

/** Qué agarres tiene sentido elegir en un ejercicio. Un arreglo vacío = esa dimensión no aplica. */
export interface GripOptions {
  types: readonly GripType[];
  widths: readonly GripWidth[];
}

const ALL_WIDTHS: readonly GripWidth[] = GRIP_WIDTHS;
const NO_TYPES: readonly GripType[] = [];
const NO_WIDTHS: readonly GripWidth[] = [];

const PRONATED_SUPINATED_NEUTRAL: readonly GripType[] = ['pronated', 'supinated', 'neutral'];
const PRONATED_NEUTRAL: readonly GripType[] = ['pronated', 'neutral'];
const PRONATED_SUPINATED: readonly GripType[] = ['pronated', 'supinated'];
const PRONATED_MIXED: readonly GripType[] = ['pronated', 'mixed'];

/** Todas las opciones: ejercicios propios del usuario, donde no sabemos qué agarres aplican. */
const FULL_OPTIONS: GripOptions = { types: GRIP_TYPES, widths: ALL_WIDTHS };

const types = (list: readonly GripType[]): GripOptions => ({ types: list, widths: NO_WIDTHS });
const widths = (): GripOptions => ({ types: NO_TYPES, widths: ALL_WIDTHS });
const both = (list: readonly GripType[]): GripOptions => ({ types: list, widths: ALL_WIDTHS });

/**
 * Agarres por ejercicio del catálogo base, según el número de su id (ver `db/seedExercises.ts`).
 * Los ejercicios que no figuran no ofrecen agarre (prensa, extensiones, curls femorales…).
 */
const CATALOG_GRIPS: Readonly<Record<number, GripOptions>> = {
  // Pecho
  1: widths(), // Press de banca con barra
  2: types(PRONATED_NEUTRAL), // Press inclinado con mancuernas
  3: widths(), // Press inclinado con barra
  5: types(PRONATED_NEUTRAL), // Press en máquina convergente
  6: widths(), // Fondos en paralelas
  47: widths(), // Flexiones
  48: types(PRONATED_NEUTRAL), // Press de banca con mancuernas
  // Espalda
  7: both(PRONATED_SUPINATED_NEUTRAL), // Jalón al pecho
  8: both(PRONATED_SUPINATED_NEUTRAL), // Dominadas
  9: both(PRONATED_SUPINATED_NEUTRAL), // Remo Gironda
  10: both(PRONATED_SUPINATED), // Remo con barra
  11: types(PRONATED_NEUTRAL), // Remo con mancuerna a una mano
  45: both(PRONATED_NEUTRAL), // Remo en T
  51: both(PRONATED_SUPINATED_NEUTRAL), // Remo invertido
  52: both(PRONATED_SUPINATED_NEUTRAL), // Remo en máquina
  // Hombros
  13: widths(), // Press militar con barra
  14: types(PRONATED_NEUTRAL), // Press de hombros con mancuernas
  17: types(PRONATED_NEUTRAL), // Face pull
  43: types(PRONATED_NEUTRAL), // Press militar con mancuernas
  73: types(PRONATED_NEUTRAL), // Press de hombros en máquina
  // Bíceps
  19: types(['supinated', 'neutral', 'pronated']), // Curl de bíceps con mancuernas
  20: both(['supinated', 'pronated']), // Curl con barra
  22: types(['supinated', 'pronated']), // Curl predicador
  44: both(['supinated', 'neutral', 'pronated']), // Curl de bíceps en polea
  // Tríceps
  23: types(PRONATED_SUPINATED_NEUTRAL), // Extensión de tríceps en polea
  24: widths(), // Press francés
  25: types(PRONATED_NEUTRAL), // Extensión de tríceps sobre la cabeza
  // Isquiotibiales / cuerpo completo
  32: types(PRONATED_MIXED), // Peso muerto rumano
  42: types(PRONATED_MIXED), // Peso muerto convencional
};

const SEED_ID = /^00000000-0000-4000-8000-([0-9a-f]{12})$/;

/** Número del ejercicio del catálogo base (1, 2, …) o null si no es del catálogo. */
function catalogNumber(exerciseId: string): number | null {
  const match = SEED_ID.exec(exerciseId);
  return match?.[1] ? Number.parseInt(match[1], 16) : null;
}

/**
 * Agarres disponibles para un ejercicio, o null si no tiene sentido elegir (la UI oculta el selector).
 * Los ejercicios propios del usuario ofrecen todas las opciones.
 */
export function getGripOptions(exercise: Pick<Exercise, 'id' | 'isCustom'>): GripOptions | null {
  if (exercise.isCustom) return FULL_OPTIONS;
  const number = catalogNumber(exercise.id);
  return number === null ? null : (CATALOG_GRIPS[number] ?? null);
}

/**
 * Descarta de una selección lo que el ejercicio no admite (p. ej. tras reemplazar un ejercicio por
 * otro): evita guardar "Supino" en un press de banca.
 */
export function clampGrip(selection: GripSelection, options: GripOptions | null): GripSelection {
  if (!options) return { grip: null, gripWidth: null };
  return {
    grip: selection.grip && options.types.includes(selection.grip) ? selection.grip : null,
    gripWidth: selection.gripWidth && options.widths.includes(selection.gripWidth) ? selection.gripWidth : null,
  };
}
