import type { Equipment, Exercise } from '../types/types';
import { normalizeSearch } from './format';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from './labels';

export interface ExerciseFilters {
  query?: string;
  /** null/undefined → cualquier equipamiento. */
  equipment?: Equipment | null;
}

/** ¿El ejercicio coincide con el texto? Busca en nombre y en músculo principal o secundarios (etiquetas en español). */
export function exerciseMatchesQuery(exercise: Exercise, query: string): boolean {
  const q = normalizeSearch(query);
  if (!q) return true;
  const haystacks = [exercise.name, MUSCLE_GROUP_LABELS[exercise.muscleGroup], ...exercise.secondaryMuscleGroups.map((m) => MUSCLE_GROUP_LABELS[m])];
  return haystacks.some((text) => normalizeSearch(text).includes(q));
}

/** Aplica búsqueda y filtro de equipamiento (combinables). Conserva el orden. */
export function filterExercises(exercises: readonly Exercise[], { query = '', equipment = null }: ExerciseFilters): Exercise[] {
  return exercises.filter((e) => (equipment === null || e.equipment === equipment) && exerciseMatchesQuery(e, query));
}

/** Equipamientos presentes en la lista, en el orden de EQUIPMENT_LABELS. */
export function availableEquipment(exercises: readonly Exercise[]): Equipment[] {
  const present = new Set(exercises.map((e) => e.equipment));
  return (Object.keys(EQUIPMENT_LABELS) as Equipment[]).filter((e) => present.has(e));
}
