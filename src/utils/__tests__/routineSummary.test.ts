import type { SplitWithDays } from '../../types/types';
import { formatRelativeDate, getLastTrainedAt, getRoutineMuscles, getSuggestedDayForSplit } from '../routineSummary';

const ex = (muscleGroup: string, targetSets: number) => ({
  targetSets,
  exercise: { muscleGroup },
});
const split = {
  days: [
    {
      id: 'd1',
      dayOrder: 0,
      exercises: [ex('chest', 4), ex('triceps', 3), ex('full_body', 9)],
    },
    {
      id: 'd2',
      dayOrder: 1,
      exercises: [ex('back', 5), ex('chest', 2), ex('biceps', 1)],
    },
  ],
} as unknown as SplitWithDays;

describe('getRoutineMuscles', () => {
  it('ordena por series, ignora cuerpo completo y respeta el límite', () => {
    expect(getRoutineMuscles(split)).toEqual(['chest', 'back', 'triceps', 'biceps']);
    expect(getRoutineMuscles(split, 2)).toEqual(['chest', 'back']);
  });
});

describe('getLastTrainedAt / getSuggestedDayForSplit', () => {
  const w = (splitDayId: string | null, startedAt: string, finishedAt: string | null = startedAt) => ({
    splitDayId,
    startedAt,
    finishedAt,
  });
  const workouts = [
    w('other', '2026-10-25T10:00:00.000Z'),
    w('d1', '2026-10-20T10:00:00.000Z'),
    w('d2', '2026-10-22T10:00:00.000Z', null), // sin terminar: no cuenta
    w(null, '2026-10-24T10:00:00.000Z'),
  ];

  it('toma la última sesión finalizada de la rutina', () => {
    expect(getLastTrainedAt(split, workouts)).toBe('2026-10-20T10:00:00.000Z');
    expect(getLastTrainedAt(split, [])).toBeNull();
  });

  it('sugiere el día siguiente al último entrenado de esa rutina', () => {
    expect(getSuggestedDayForSplit(split, workouts)?.id).toBe('d2');
    expect(getSuggestedDayForSplit(split, [w('d2', '2026-10-26T10:00:00.000Z')])?.id).toBe('d1');
    expect(getSuggestedDayForSplit(split, [])?.id).toBe('d1');
  });
});

describe('formatRelativeDate', () => {
  const now = new Date(2026, 9, 23, 15, 0);
  const at = (day: number, month = 9) => new Date(2026, month, day, 8, 0).toISOString();
  it('usa días calendario', () => {
    expect(formatRelativeDate(at(23), now)).toBe('Hoy');
    expect(formatRelativeDate(at(22), now)).toBe('Ayer');
    expect(formatRelativeDate(at(20), now)).toBe('Hace 3 días');
    expect(formatRelativeDate(at(9), now)).toBe('Hace 2 semanas');
    expect(formatRelativeDate(at(1, 7), now)).toBe('Hace 2 meses');
    expect(formatRelativeDate(new Date(2024, 9, 1).toISOString(), now)).toBe('Hace 2 años');
  });
});
