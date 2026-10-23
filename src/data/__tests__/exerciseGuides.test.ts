import { SEED_EXERCISES } from '../../db/seedExercises';
import { getExerciseGuide } from '../exerciseGuides';

describe('guías de ejercicios', () => {
  it('cada ejercicio del catálogo base tiene su guía', () => {
    const missing = SEED_EXERCISES.filter((e) => !getExerciseGuide(e.id)).map((e) => e.name);
    expect(missing).toEqual([]);
  });

  it('los ejercicios propios no tienen guía', () => {
    expect(getExerciseGuide('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')).toBeNull();
  });
});
