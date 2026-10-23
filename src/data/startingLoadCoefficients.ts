import type { UUID } from '../types/types';

/**
 * Coeficientes para estimar el peso inicial de un ejercicio que el usuario nunca hizo.
 *
 * Cada valor es el 1RM esperado como FRACCIÓN DEL PESO CORPORAL, para un principiante y para un
 * intermedio, por sexo. Son valores propios y conservadores: parten de las relaciones fuerza/peso
 * corporal que se publican habitualmente para los ejercicios básicos (sentadilla, banca, peso
 * muerto, press militar, remo) y se extrapolan al resto según el patrón de movimiento. En
 * máquinas y poleas el peso de la pila varía mucho entre marcas: el resultado es un punto de
 * partida para ajustar, no una prescripción.
 *
 * Unidad del peso que sale (la misma que el usuario carga en la app):
 * - Mancuernas: peso de UNA mancuerna (lo que se agarra con cada mano).
 * - Barra, máquina, polea: peso total cargado.
 *
 * Los ejercicios con peso corporal (dominadas, fondos, plancha…) no tienen coeficiente: no se
 * inventa un lastre.
 */
export interface StartingLoadCoefficient {
  male: { beginner: number; intermediate: number };
  female: { beginner: number; intermediate: number };
  /** Peso mínimo que se puede cargar (barra vacía, barra EZ, primera placa de la pila). */
  minimumKg?: number;
}

/** Mismo formato de ID que el catálogo base (`src/db/seedExercises.ts`). */
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

const c = (
  maleBeginner: number,
  maleIntermediate: number,
  femaleBeginner: number,
  femaleIntermediate: number,
  minimumKg?: number,
): StartingLoadCoefficient => ({
  male: { beginner: maleBeginner, intermediate: maleIntermediate },
  female: { beginner: femaleBeginner, intermediate: femaleIntermediate },
  ...(minimumKg !== undefined && { minimumKg }),
});

/** Barra olímpica vacía y barra EZ. */
const BAR = 20;
const EZ_BAR = 10;

const COEFFICIENTS: Readonly<Record<number, StartingLoadCoefficient>> = {
  // Pecho
  1: c(0.75, 1.0, 0.4, 0.6, BAR), // Press de banca con barra
  2: c(0.25, 0.35, 0.13, 0.2), // Press inclinado con mancuernas (por mancuerna)
  3: c(0.6, 0.85, 0.35, 0.5, BAR), // Press inclinado con barra
  4: c(0.2, 0.3, 0.12, 0.18), // Aperturas en polea (total)
  5: c(0.6, 0.85, 0.35, 0.5), // Press en máquina convergente
  // Espalda
  7: c(0.6, 0.8, 0.4, 0.55), // Jalón al pecho
  9: c(0.6, 0.8, 0.4, 0.55), // Remo Gironda
  10: c(0.65, 0.85, 0.4, 0.55, BAR), // Remo con barra
  11: c(0.3, 0.42, 0.16, 0.24), // Remo con mancuerna a una mano
  45: c(0.6, 0.85, 0.35, 0.5, EZ_BAR), // Remo en T (discos cargados)
  12: c(0.3, 0.4, 0.18, 0.25), // Pullover en polea
  // Hombros
  13: c(0.5, 0.65, 0.3, 0.4, BAR), // Press militar con barra
  14: c(0.2, 0.28, 0.11, 0.16), // Press de hombros con mancuernas (sentado)
  43: c(0.18, 0.25, 0.1, 0.14), // Press militar con mancuernas (de pie)
  15: c(0.08, 0.11, 0.045, 0.065), // Vuelos laterales
  16: c(0.06, 0.09, 0.035, 0.05), // Vuelos laterales en polea (un brazo)
  17: c(0.3, 0.4, 0.18, 0.25), // Face pull
  18: c(0.07, 0.1, 0.04, 0.06), // Pájaros
  46: c(0.35, 0.5, 0.2, 0.3), // Posterior en máquina
  // Bíceps
  19: c(0.13, 0.19, 0.07, 0.11), // Curl con mancuernas
  20: c(0.35, 0.5, 0.2, 0.3, EZ_BAR), // Curl con barra
  21: c(0.15, 0.21, 0.08, 0.12), // Curl martillo
  22: c(0.28, 0.4, 0.16, 0.23), // Curl predicador
  44: c(0.3, 0.42, 0.18, 0.25), // Curl en polea
  // Tríceps
  23: c(0.35, 0.5, 0.2, 0.3), // Extensión en polea
  24: c(0.3, 0.42, 0.17, 0.25, EZ_BAR), // Press francés
  25: c(0.3, 0.42, 0.17, 0.25), // Extensión sobre la cabeza (polea)
  26: c(0.6, 0.85, 0.35, 0.5, BAR), // Press de banca agarre cerrado
  // Piernas
  27: c(1.0, 1.35, 0.7, 1.0, BAR), // Sentadilla con barra
  28: c(1.6, 2.4, 1.2, 1.8), // Prensa de piernas
  29: c(1.0, 1.5, 0.7, 1.05), // Sentadilla hack
  30: c(0.5, 0.75, 0.35, 0.5), // Extensión de cuádriceps
  31: c(0.2, 0.3, 0.12, 0.18), // Sentadilla búlgara (por mancuerna)
  32: c(0.9, 1.2, 0.65, 0.9, BAR), // Peso muerto rumano
  33: c(0.35, 0.5, 0.25, 0.35), // Curl femoral acostado
  34: c(0.4, 0.55, 0.28, 0.38), // Curl femoral sentado
  35: c(1.0, 1.5, 0.9, 1.4, BAR), // Hip thrust
  36: c(0.6, 0.9, 0.5, 0.75), // Abducción en máquina
  37: c(1.0, 1.5, 0.7, 1.0), // Elevación de talones de pie
  38: c(0.6, 0.9, 0.4, 0.6), // Elevación de talones sentado
  // Core y cuerpo completo
  39: c(0.4, 0.6, 0.25, 0.4), // Crunch en polea
  42: c(1.25, 1.6, 0.9, 1.2, BAR), // Peso muerto convencional
  // Ampliación del catálogo (fase 7)
  48: c(0.28, 0.4, 0.15, 0.22), // Press de banca con mancuernas (por mancuerna)
  49: c(0.1, 0.15, 0.06, 0.09), // Aperturas con mancuernas (por mancuerna)
  50: c(0.3, 0.45, 0.18, 0.28), // Aperturas en máquina
  52: c(0.6, 0.85, 0.4, 0.55), // Remo en máquina
  53: c(0.17, 0.24, 0.09, 0.14), // Press Arnold (por mancuerna)
  56: c(0.07, 0.1, 0.04, 0.06), // Patada de tríceps (por mancuerna)
  57: c(0.15, 0.22, 0.09, 0.14), // Extensión sobre la cabeza con mancuerna (una mancuerna)
  59: c(0.1, 0.15, 0.05, 0.09), // Curl inclinado (por mancuerna)
  60: c(0.3, 0.45, 0.2, 0.3), // Sentadilla goblet (una mancuerna)
  61: c(0.2, 0.3, 0.12, 0.18), // Zancadas con mancuernas (por mancuerna)
  63: c(0.3, 0.42, 0.2, 0.3), // Peso muerto rumano con mancuernas (por mancuerna)
  65: c(0.35, 0.55, 0.3, 0.5), // Hip thrust con mancuerna (una mancuerna)
  66: c(0.17, 0.25, 0.1, 0.16), // Subida al banco (por mancuerna)
  67: c(0.2, 0.3, 0.12, 0.2), // Elevación de talones con mancuernas (por mancuerna)
  68: c(0.12, 0.18, 0.1, 0.16), // Patada de glúteo en polea
  72: c(0.2, 0.3, 0.12, 0.2), // Swing con kettlebell (una kettlebell)
  73: c(0.45, 0.65, 0.28, 0.4), // Press de hombros en máquina
};

const BY_ID: ReadonlyMap<string, StartingLoadCoefficient> = new Map(
  Object.entries(COEFFICIENTS).map(([n, coefficient]) => [id(Number(n)), coefficient]),
);

export function getStartingLoadCoefficient(exerciseId: UUID): StartingLoadCoefficient | null {
  return BY_ID.get(exerciseId) ?? null;
}
