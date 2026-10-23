import { injuryCautions } from '../data/trainingConstraints';
import type { Equipment, Exercise, Injury, UUID } from '../types/types';

/** Mismo formato de ID que el catálogo base (`src/db/seedExercises.ts`). */
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

/**
 * Reemplazos curados del catálogo base, del más parecido al menos parecido: mismo patrón de
 * movimiento y músculos, con otro equipamiento (la idea es poder seguir cuando una máquina
 * está ocupada). Clave y valores son los números de ID del catálogo.
 */
const CURATED: Readonly<Record<number, readonly number[]>> = {
  // Pecho
  1: [2, 48, 5, 3, 6, 47], // Press de banca con barra
  2: [3, 5, 1, 4, 48], // Press inclinado con mancuernas
  3: [2, 5, 1], // Press inclinado con barra
  4: [5, 2, 6], // Aperturas en polea
  5: [1, 2, 3, 6, 48, 50], // Press en máquina convergente
  6: [26, 5, 1, 55, 47], // Fondos en paralelas
  // Espalda
  7: [8, 12, 9, 52], // Jalón al pecho
  8: [7, 12, 9, 51], // Dominadas
  9: [11, 45, 10, 7, 52, 51], // Remo Gironda
  10: [45, 11, 9], // Remo con barra
  11: [9, 45, 10, 51, 52], // Remo con mancuerna a una mano
  45: [10, 11, 9], // Remo en T
  12: [7, 8], // Pullover en polea
  // Hombros
  13: [43, 14, 53, 73], // Press militar con barra
  14: [43, 13, 53, 73], // Press de hombros con mancuernas
  43: [14, 13, 53, 73], // Press militar con mancuernas
  15: [16], // Vuelos laterales
  16: [15], // Vuelos laterales en polea
  17: [46, 18], // Face pull
  18: [46, 17], // Pájaros
  46: [18, 17], // Posterior en máquina
  // Brazos
  19: [20, 44, 21, 22, 59], // Curl de bíceps con mancuernas
  20: [19, 44, 22], // Curl con barra
  21: [19, 44, 20, 59], // Curl martillo
  22: [20, 44, 19], // Curl predicador
  44: [19, 20, 22], // Curl de bíceps en polea
  23: [25, 24, 26, 56, 57, 55], // Extensión de tríceps en polea
  24: [25, 23, 26, 57], // Press francés
  25: [24, 23, 57, 56], // Extensión de tríceps sobre la cabeza
  26: [6, 24, 23, 58, 55], // Press de banca agarre cerrado
  // Piernas
  27: [29, 28, 31, 60, 62], // Sentadilla con barra
  28: [29, 27, 31, 60, 66], // Prensa de piernas
  29: [28, 27, 31, 60], // Sentadilla hack
  30: [31, 28, 29], // Extensión de cuádriceps
  31: [28, 29, 27, 61, 66, 60], // Sentadilla búlgara
  32: [33, 34, 35, 63], // Peso muerto rumano
  33: [34, 32, 63], // Curl femoral acostado
  34: [33, 32], // Curl femoral sentado
  35: [32, 31, 36, 65, 64, 68], // Hip thrust
  36: [35, 31, 68, 64], // Abducción de cadera en máquina
  37: [38, 67], // Elevación de talones de pie
  38: [37, 67], // Elevación de talones sentado
  // Core y compuestos
  39: [40, 41, 69, 74], // Crunch en polea
  40: [39, 41, 74, 69], // Elevación de piernas colgado
  41: [40, 39, 70, 71], // Plancha
  42: [32, 27, 10], // Peso muerto convencional
  // Ampliación del catálogo (fase 7)
  47: [48, 2, 5, 6], // Flexiones
  48: [2, 1, 5, 47], // Press de banca con mancuernas
  49: [4, 50], // Aperturas con mancuernas
  50: [4, 49, 5], // Aperturas en máquina
  51: [11, 9, 52, 7], // Remo invertido
  52: [9, 11, 51, 10], // Remo en máquina
  53: [14, 43, 73, 13], // Press Arnold
  54: [14, 43, 53, 47], // Flexiones en pica
  55: [23, 56, 58, 6], // Fondos en banco
  56: [23, 57, 25], // Patada de tríceps
  57: [25, 24, 56, 23], // Extensión de tríceps sobre la cabeza con mancuerna
  58: [26, 55, 23, 47], // Flexiones diamante
  59: [19, 44, 21, 22], // Curl inclinado con mancuernas
  60: [27, 31, 28, 62], // Sentadilla goblet
  61: [31, 66, 60, 28], // Zancadas con mancuernas
  62: [60, 27, 64], // Sentadilla con peso corporal
  63: [32, 33, 34, 65], // Peso muerto rumano con mancuernas
  64: [65, 35, 36], // Puente de glúteos
  65: [35, 64, 68], // Hip thrust con mancuerna
  66: [61, 31, 60], // Subida al banco
  67: [37, 38], // Elevación de talones con mancuernas
  68: [36, 35, 65], // Patada de glúteo en polea
  69: [39, 40, 74, 41], // Abdominales
  70: [41, 71, 69], // Plancha lateral
  71: [41, 70, 74], // Bicho muerto
  72: [35, 32, 65, 42], // Swing con kettlebell
  73: [14, 43, 53, 13], // Press de hombros en máquina
  74: [40, 69, 71], // Elevación de piernas acostado
};

const CURATED_BY_ID: ReadonlyMap<string, readonly string[]> = new Map(
  Object.entries(CURATED).map(([key, values]) => [id(Number(key)), values.map(id)]),
);

/**
 * Ejercicios para reemplazar a `exercise` (p. ej. porque la máquina está ocupada).
 * Primero los curados; después, del mismo grupo muscular, los que comparten más músculos
 * secundarios (así entran también los ejercicios propios del usuario).
 *
 * @param excludeIds ejercicios que no se ofrecen (p. ej. los que ya están en la sesión).
 * @param constraints equipamiento disponible (lo demás no se ofrece) y lesiones del usuario
 *   (los ejercicios a cuidar quedan al final, no se ocultan).
 */
export function getExerciseAlternatives(
  exercise: Exercise,
  catalog: readonly Exercise[],
  excludeIds: ReadonlySet<UUID> = new Set(),
  limit = 5,
  constraints: { equipment?: ReadonlySet<Equipment>; injuries?: readonly Injury[] } = {},
): Exercise[] {
  const { equipment, injuries = [] } = constraints;
  const available = catalog.filter(
    (e) =>
      e.id !== exercise.id &&
      !excludeIds.has(e.id) &&
      !e.deletedAt &&
      (!equipment || equipment.has(e.equipment)),
  );
  const byId = new Map(available.map((e) => [e.id, e]));

  const curated = (CURATED_BY_ID.get(exercise.id) ?? [])
    .map((alternativeId) => byId.get(alternativeId))
    .filter((e): e is Exercise => e !== undefined);
  const chosen = new Set(curated.map((e) => e.id));

  const shared = (e: Exercise) => e.secondaryMuscleGroups.filter((g) => exercise.secondaryMuscleGroups.includes(g)).length;
  const sameMuscle = available
    .filter((e) => !chosen.has(e.id) && e.muscleGroup === exercise.muscleGroup)
    .sort((a, b) => shared(b) - shared(a) || a.name.localeCompare(b.name, 'es'));

  const ranked = [...curated, ...sameMuscle];
  // Orden estable: primero los que no hay que cuidar por una lesión.
  const safe = ranked.filter((e) => injuryCautions(e.id, injuries).length === 0);
  const cautious = ranked.filter((e) => injuryCautions(e.id, injuries).length > 0);
  return [...safe, ...cautious].slice(0, limit);
}
