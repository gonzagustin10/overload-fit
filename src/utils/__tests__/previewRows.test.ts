import { buildPreviewRows } from '../import/previewRows';
import type { ImportedWorkout } from '../import/types';

const workout = (date: string, exercises: [string, [number, number][]][]): ImportedWorkout => ({
  title: 't',
  startedAt: date,
  finishedAt: date,
  notes: null,
  exercises: exercises.map(([name, sets]) => ({
    name,
    sets: sets.map(([weightKg, reps]) => ({ setType: 'normal' as const, weightKg, reps, rpe: null })),
  })),
});

describe('buildPreviewRows', () => {
  const workouts = [
    workout('2026-10-01T10:00:00.000Z', [
      ['Press banca', [[80, 8], [80, 7]]],
      ['Remo', [[60, 10]]],
    ]),
    workout('2026-10-03T10:00:00.000Z', [['Sentadilla', [[100, 5]]]]),
  ];

  it('toma las primeras series reales en orden, cruzando sesiones', () => {
    expect(buildPreviewRows(workouts, 4)).toEqual([
      { date: '2026-10-01T10:00:00.000Z', exercise: 'Press banca', weightKg: 80, reps: 8 },
      { date: '2026-10-01T10:00:00.000Z', exercise: 'Press banca', weightKg: 80, reps: 7 },
      { date: '2026-10-01T10:00:00.000Z', exercise: 'Remo', weightKg: 60, reps: 10 },
      { date: '2026-10-03T10:00:00.000Z', exercise: 'Sentadilla', weightKg: 100, reps: 5 },
    ]);
  });

  it('respeta el límite y devuelve todo si hay menos series', () => {
    expect(buildPreviewRows(workouts, 2)).toHaveLength(2);
    expect(buildPreviewRows(workouts, 50)).toHaveLength(4);
    expect(buildPreviewRows([], 5)).toEqual([]);
  });
});
