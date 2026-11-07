import type { Equipment, Exercise, MuscleGroup } from '../../types/types';
import { availableEquipment, exerciseMatchesQuery, filterExercises } from '../exerciseSearch';

const ex = (name: string, muscleGroup: MuscleGroup, equipment: Equipment, secondary: MuscleGroup[] = []): Exercise =>
  ({ id: name, userId: null, name, muscleGroup, secondaryMuscleGroups: secondary, equipment, isCustom: false }) as Exercise;

const list = [
  ex('Press banca', 'chest', 'barbell', ['triceps', 'shoulders']),
  ex('Aperturas con mancuernas', 'chest', 'dumbbell'),
  ex('Curl de bíceps', 'biceps', 'dumbbell'),
  ex('Jalón al pecho', 'back', 'cable', ['biceps']),
];

describe('exerciseSearch', () => {
  it('busca por nombre sin distinguir acentos ni mayúsculas', () => {
    expect(filterExercises(list, { query: 'BICEPS' }).map((e) => e.name)).toContain('Curl de bíceps');
  });

  it('busca por músculo principal y secundarios', () => {
    expect(filterExercises(list, { query: 'pecho' }).map((e) => e.name)).toEqual([
      'Press banca',
      'Aperturas con mancuernas',
      'Jalón al pecho',
    ]);
    expect(filterExercises(list, { query: 'tríceps' }).map((e) => e.name)).toEqual(['Press banca']);
    expect(filterExercises(list, { query: 'bíceps' }).map((e) => e.name)).toEqual(['Curl de bíceps', 'Jalón al pecho']);
  });

  it('combina texto y equipamiento', () => {
    expect(filterExercises(list, { query: 'pecho', equipment: 'dumbbell' }).map((e) => e.name)).toEqual(['Aperturas con mancuernas']);
    expect(filterExercises(list, { equipment: 'cable' })).toHaveLength(1);
    expect(filterExercises(list, {})).toHaveLength(4);
  });

  it('texto vacío coincide con todo', () => {
    expect(exerciseMatchesQuery(list[0]!, '   ')).toBe(true);
  });

  it('lista solo los equipamientos presentes', () => {
    expect(availableEquipment(list)).toEqual(['barbell', 'dumbbell', 'cable']);
  });
});
