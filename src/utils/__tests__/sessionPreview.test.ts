import type { MuscleGroup } from '../../types/types';
import { estimateSessionMinutes, muscleDistribution } from '../sessionPreview';

const ex = (
  muscleGroup: MuscleGroup,
  secondaryMuscleGroups: MuscleGroup[],
  targetSets: number,
  restSeconds = 90,
  supersetGroup: number | null = null,
) => ({ exercise: { muscleGroup, secondaryMuscleGroups }, targetSets, restSeconds, supersetGroup });

describe('estimateSessionMinutes', () => {
  it('suma ejecución y descansos entre series', () => {
    // 3 × 45 s + 2 × 90 s = 315 s ≈ 5 min
    expect(estimateSessionMinutes([ex('chest', [], 3)])).toBe(5);
    expect(estimateSessionMinutes([ex('chest', [], 3)], 2)).toBe(7);
  });

  it('en una superserie descansa solo el último del grupo', () => {
    const superset = [ex('chest', [], 3, 90, 1), ex('back', [], 3, 90, 1)];
    // 6 × 45 s + 2 × 90 s = 450 s → 8 min (sin superserie serían 11)
    expect(estimateSessionMinutes(superset)).toBe(8);
    expect(estimateSessionMinutes(superset.map((e) => ({ ...e, supersetGroup: null })))).toBe(11);
  });
});

describe('muscleDistribution', () => {
  it('cuenta media serie por músculo secundario y ordena de mayor a menor', () => {
    expect(
      muscleDistribution([ex('chest', ['triceps', 'shoulders'], 4), ex('triceps', [], 3), ex('back', ['biceps'], 3)]),
    ).toEqual([
      { muscle: 'triceps', sets: 5 },
      { muscle: 'chest', sets: 4 },
      { muscle: 'back', sets: 3 },
      { muscle: 'shoulders', sets: 2 },
      { muscle: 'biceps', sets: 1.5 },
    ]);
  });
});
