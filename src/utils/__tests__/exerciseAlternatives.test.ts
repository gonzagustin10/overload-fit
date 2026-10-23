import { SEED_EXERCISES } from '../../db/seedExercises';
import type { Exercise } from '../../types/types';
import { getExerciseAlternatives } from '../exerciseAlternatives';

const NOW = '2026-10-23T10:00:00.000Z';
const catalog: Exercise[] = SEED_EXERCISES.map((e) => ({
  ...e,
  userId: null,
  isCustom: false,
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
}));
const byName = (name: string): Exercise => {
  const exercise = catalog.find((e) => e.name === name);
  if (!exercise) throw new Error(`falta ${name}`);
  return exercise;
};
const names = (list: readonly Exercise[]) => list.map((e) => e.name);

describe('getExerciseAlternatives', () => {
  it('sugiere primero los reemplazos curados (máquina ocupada → mismo patrón)', () => {
    expect(names(getExerciseAlternatives(byName('Sentadilla hack'), catalog)).slice(0, 3)).toEqual([
      'Prensa de piernas',
      'Sentadilla con barra',
      'Sentadilla búlgara',
    ]);
    expect(names(getExerciseAlternatives(byName('Curl femoral acostado'), catalog))[0]).toBe('Curl femoral sentado');
  });

  it('no ofrece el mismo ejercicio ni los que ya están en la sesión', () => {
    const hack = byName('Sentadilla hack');
    const alternatives = getExerciseAlternatives(hack, catalog, new Set([byName('Prensa de piernas').id]));
    expect(names(alternatives)).not.toContain('Prensa de piernas');
    expect(names(alternatives)).not.toContain('Sentadilla hack');
  });

  it('completa con ejercicios del mismo grupo muscular (incluidos los propios)', () => {
    const custom: Exercise = { ...byName('Prensa de piernas'), id: 'custom-1', name: 'Prensa horizontal', userId: 'u1', isCustom: true };
    const alternatives = getExerciseAlternatives(byName('Extensión de cuádriceps'), [...catalog, custom], new Set(), 10);
    expect(names(alternatives)).toContain('Prensa horizontal');
    expect(alternatives.every((e) => e.muscleGroup === 'quads')).toBe(true);
  });

  it('todo ejercicio del catálogo base tiene al menos una alternativa', () => {
    const without = catalog.filter((e) => getExerciseAlternatives(e, catalog).length === 0).map((e) => e.name);
    expect(without).toEqual([]);
  });
});
