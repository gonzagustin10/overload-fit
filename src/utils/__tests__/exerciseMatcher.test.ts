import { IMPORT_ALIASES } from '../../data/importAliases';
import { SEED_EXERCISES } from '../../db/seedExercises';
import type { Exercise } from '../../types/types';
import { createExerciseMatcher, inferEquipment, normalizeExerciseName } from '../import/exerciseMatcher';

const NOW = '2026-10-23T10:00:00.000Z';
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const catalog: Exercise[] = SEED_EXERCISES.map((e) => ({ ...e, userId: null, isCustom: false, createdAt: NOW, updatedAt: NOW, deletedAt: null }));
const matcher = createExerciseMatcher(catalog);

describe('tabla de alias', () => {
  it('todos los números existen en el catálogo y ningún nombre apunta a dos ejercicios', () => {
    const seen = new Map<string, string>();
    for (const [n, names] of Object.entries(IMPORT_ALIASES)) {
      expect(catalog.some((e) => e.id === id(Number(n)))).toBe(true);
      for (const name of names) {
        const key = normalizeExerciseName(name);
        expect([name, seen.get(key) ?? n]).toEqual([name, n]); // mismo ejercicio o primera vez
        seen.set(key, n);
      }
    }
  });

  it('cubre la mayoría del catálogo', () => {
    const covered = catalog.filter((e) => Object.keys(IMPORT_ALIASES).includes(String(parseInt(e.id.slice(-12), 16))));
    expect(covered.length).toBeGreaterThanOrEqual(catalog.length - 2);
  });
});

describe('normalizeExerciseName', () => {
  it('ignora mayúsculas, tildes, paréntesis y signos', () => {
    expect(normalizeExerciseName('Bench Press (Barbell)')).toBe('bench press barbell');
    expect(normalizeExerciseName('  Pájaros — (deltoides)  ')).toBe('pajaros deltoides');
  });
});

describe('match', () => {
  it('empareja los nombres habituales de Hevy y Strong', () => {
    expect(matcher.match('Bench Press (Barbell)')).toBe(id(1));
    expect(matcher.match('bench press (barbell)')).toBe(id(1));
    expect(matcher.match('Squat (Barbell)')).toBe(id(27));
    expect(matcher.match('Lat Pulldown (Cable)')).toBe(id(7));
    expect(matcher.match('Overhead Press (Barbell)')).toBe(id(13));
    expect(matcher.match('Romanian Deadlift (Dumbbell)')).toBe(id(63));
  });

  it('empareja también por el nombre en español del catálogo', () => {
    expect(matcher.match('Sentadilla hack')).toBe(id(29));
    expect(matcher.match('plancha')).toBe(id(41));
  });

  it('un ejercicio propio con el mismo nombre gana sobre el del catálogo', () => {
    const custom: Exercise = { ...(catalog[0] as Exercise), id: 'propio-1', name: 'Plancha', userId: 'u', isCustom: true };
    expect(createExerciseMatcher([...catalog, custom]).match('Plancha')).toBe('propio-1');
  });

  it('un ejercicio borrado no se empareja y lo desconocido devuelve null', () => {
    const removed = catalog.map((e) => (e.id === id(41) ? { ...e, deletedAt: NOW } : e));
    expect(createExerciseMatcher(removed).match('Plank')).toBeNull();
    expect(matcher.match('Zottman Curl')).toBeNull();
    expect(matcher.match('')).toBeNull();
  });
});

describe('suggest', () => {
  it('sugiere los más parecidos para lo que no se pudo emparejar', () => {
    const names = (query: string) => matcher.suggest(query).map((e) => e.name);
    expect(names('Incline Bench Press (Smith Machine)')).toEqual(
      expect.arrayContaining(['Press inclinado con barra']),
    );
    expect(names('Dumbbell Curl Supinated')[0]).toBe('Curl de bíceps con mancuernas');
    expect(names('Zzz Qqq')).toEqual([]);
  });

  it('respeta el límite', () => {
    expect(matcher.suggest('Curl', 2).length).toBeLessThanOrEqual(2);
  });
});

describe('inferEquipment', () => {
  it('deduce el equipamiento del nombre', () => {
    expect(inferEquipment('Curl (Dumbbell)')).toBe('dumbbell');
    expect(inferEquipment('Row (Barbell)')).toBe('barbell');
    expect(inferEquipment('Chest Press (Machine)')).toBe('machine');
    expect(inferEquipment('Triceps Pushdown')).toBe('cable');
    expect(inferEquipment('Pull Up (Assisted)')).toBe('bodyweight');
    expect(inferEquipment('Yoga')).toBe('other');
  });
});
