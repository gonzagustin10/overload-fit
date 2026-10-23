import { buildWarmupSets, exercisesToWarmUp } from '../warmup';

describe('buildWarmupSets', () => {
  it('sube en dos escalones redondeados al incremento', () => {
    expect(buildWarmupSets(100, 2.5, 'barbell')).toEqual([
      { weightKg: 50, reps: 8 },
      { weightKg: 70, reps: 5 },
    ]);
    expect(buildWarmupSets(32, 2, 'dumbbell')).toEqual([
      { weightKg: 16, reps: 8 },
      { weightKg: 22, reps: 5 },
    ]);
  });

  it('en barra nunca baja de la barra vacía ni repite escalones', () => {
    expect(buildWarmupSets(30, 2.5, 'barbell')).toEqual([{ weightKg: 20, reps: 8 }]);
    expect(buildWarmupSets(20, 2.5, 'barbell')).toEqual([]);
  });

  it('sin peso no hay calentamiento', () => {
    expect(buildWarmupSets(0, 2.5, 'machine')).toEqual([]);
    expect(buildWarmupSets(10, 2.5, 'bodyweight')).toEqual([]);
  });
});

describe('exercisesToWarmUp', () => {
  it('elige el primer ejercicio con peso de cada grupo muscular', () => {
    const list = [
      { exercise: { muscleGroup: 'chest' as const, equipment: 'barbell' as const }, workingWeightKg: 80 },
      { exercise: { muscleGroup: 'chest' as const, equipment: 'dumbbell' as const }, workingWeightKg: 30 },
      { exercise: { muscleGroup: 'back' as const, equipment: 'bodyweight' as const }, workingWeightKg: 0 },
      { exercise: { muscleGroup: 'back' as const, equipment: 'cable' as const }, workingWeightKg: 60 },
      { exercise: { muscleGroup: 'shoulders' as const, equipment: 'dumbbell' as const }, workingWeightKg: 0 },
    ];
    expect(exercisesToWarmUp(list)).toEqual([0, 3]);
  });
});
