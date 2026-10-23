import type { Equipment, Injury, TrainingLocation, UUID } from '../types/types';

/**
 * Equipamiento disponible según dónde entrena el usuario. Es una aproximación: el catálogo solo
 * distingue tipo de equipamiento, no máquinas puntuales.
 */
export const LOCATION_EQUIPMENT: Readonly<Record<TrainingLocation, readonly Equipment[]>> = {
  commercial_gym: ['barbell', 'dumbbell', 'machine', 'cable', 'bodyweight', 'kettlebell', 'band', 'other'],
  // Gimnasio chico: barras, mancuernas y alguna polea, pocas máquinas.
  small_gym: ['barbell', 'dumbbell', 'cable', 'bodyweight', 'kettlebell', 'band', 'other'],
  home_dumbbells: ['dumbbell', 'bodyweight', 'kettlebell', 'band'],
  bodyweight: ['bodyweight', 'band'],
};

/** null (sin indicar) → todo disponible. */
export function availableEquipment(location: TrainingLocation | null): ReadonlySet<Equipment> {
  return new Set(LOCATION_EQUIPMENT[location ?? 'commercial_gym']);
}

/** Mismo formato de ID que el catálogo base (`src/db/seedExercises.ts`). */
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

/**
 * Ejercicios del catálogo que conviene cuidar con cada lesión o molestia (criterio propio y
 * general: carga axial sobre la columna, flexión profunda de rodilla, brazos por encima de la
 * cabeza, etc.). No se bloquean: se avisa y, al buscar reemplazos, quedan al final.
 * No reemplaza la indicación de un profesional.
 */
const INJURY_CAUTIONS: Readonly<Record<Injury, readonly number[]>> = {
  // Carga axial y flexión de tronco cargada.
  back: [10, 13, 27, 32, 42, 43, 45, 63, 72],
  // Flexión profunda o extensión cargada de rodilla.
  knee: [27, 29, 30, 31, 60, 61, 62, 66],
  // Flexión profunda de cadera cargada.
  hip: [27, 31, 42, 60, 62],
  // Brazos por encima de la cabeza y estiramiento con carga en posición extrema.
  shoulder: [1, 3, 6, 12, 13, 14, 25, 43, 47, 48, 53, 54, 55, 57, 73],
  // Extensión de codo con carga y agarres que tensan el codo.
  elbow: [6, 20, 22, 24, 25, 26, 55, 56, 57, 58],
  // Barra recta y apoyo sobre las muñecas.
  wrist: [1, 6, 20, 24, 26, 41, 47, 54, 55, 58, 70],
};

const CAUTIONS_BY_ID: ReadonlyMap<string, Injury[]> = (() => {
  const map = new Map<string, Injury[]>();
  for (const [injury, ids] of Object.entries(INJURY_CAUTIONS) as [Injury, readonly number[]][]) {
    for (const n of ids) map.set(id(n), [...(map.get(id(n)) ?? []), injury]);
  }
  return map;
})();

/** Lesiones del usuario por las que conviene tener cuidado con este ejercicio. */
export function injuryCautions(exerciseId: UUID, injuries: readonly Injury[]): Injury[] {
  if (injuries.length === 0) return [];
  return (CAUTIONS_BY_ID.get(exerciseId) ?? []).filter((injury) => injuries.includes(injury));
}
