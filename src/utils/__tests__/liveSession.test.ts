import { nextSetDetail, nextSetLabel } from '../nextSet';
import type { RecordSet } from '../personalRecords';
import { formatPreviousSet, lastSessionSets } from '../previousSets';
import { sessionPrs } from '../sessionPrs';

const rs = (workoutLogId: string, startedAt: string, setNumber: number, weightKg: number, reps: number): RecordSet => ({
  workoutLogId,
  startedAt,
  setNumber,
  weightKg,
  reps,
  isCompleted: true,
  isWarmup: false,
});

describe('lastSessionSets / formatPreviousSet', () => {
  const history = [
    rs('a', '2026-10-01T10:00:00.000Z', 1, 40, 8),
    rs('b', '2026-10-08T10:00:00.000Z', 2, 52.5, 6),
    rs('b', '2026-10-08T10:00:00.000Z', 1, 50, 8),
  ];

  it('toma la última sesión ordenada por serie', () => {
    expect(lastSessionSets(history)).toEqual([
      { weightKg: 50, reps: 8 },
      { weightKg: 52.5, reps: 6 },
    ]);
  });

  it('sin historial devuelve vacío y se muestra "—"', () => {
    expect(lastSessionSets(undefined)).toEqual([]);
    expect(formatPreviousSet([], 1, 'kg')).toBe('—');
  });

  it('formatea kg×reps, "—" para calentamiento o series que no existían', () => {
    const prev = lastSessionSets(history);
    expect(formatPreviousSet(prev, 1, 'kg')).toBe('50×8');
    expect(formatPreviousSet(prev, 2, 'kg')).toBe('52.5×6');
    expect(formatPreviousSet(prev, 3, 'kg')).toBe('—');
    expect(formatPreviousSet(prev, 0, 'kg')).toBe('—');
  });

  it('convierte a libras según la unidad', () => {
    expect(formatPreviousSet([{ weightKg: 45.359237, reps: 5 }], 1, 'lb')).toBe('100×5');
  });
});

describe('nextSetLabel', () => {
  const ex = (id: string, name: string, done: boolean[]) => ({
    exercise: { id, name },
    sets: done.map((isCompleted) => ({ isCompleted, setType: 'normal' })),
  });

  it('busca la siguiente serie pendiente desde el ejercicio del descanso', () => {
    const list = [ex('1', 'Press', [true, false]), ex('2', 'Jalón', [false])];
    expect(nextSetLabel(list, '1')).toBe('Press · Serie 2');
  });

  it('pasa al siguiente ejercicio y da la vuelta', () => {
    const list = [ex('1', 'Press', [false]), ex('2', 'Jalón', [true])];
    expect(nextSetLabel(list, '2')).toBe('Press · Serie 1');
  });

  it('null si no queda nada', () => {
    expect(nextSetLabel([ex('1', 'Press', [true])], '1')).toBeNull();
    expect(nextSetLabel([], null)).toBeNull();
  });
});

describe('sessionPrs', () => {
  const exercises = new Map([['e1', { name: 'Press' }]]);
  const saved = (sets: { n: number; kg: number; reps: number }[]) =>
    ({
      id: 'new',
      startedAt: '2026-10-15T10:00:00.000Z',
      sets: sets.map((s) => ({
        id: `s${s.n}`,
        workoutLogId: 'new',
        exerciseId: 'e1',
        setNumber: s.n,
        weightKg: s.kg,
        reps: s.reps,
        isCompleted: true,
        isWarmup: false,
      })),
    }) as unknown as Parameters<typeof sessionPrs>[1];

  const history = { e1: [rs('old', '2026-10-08T10:00:00.000Z', 1, 40, 8)] };

  it('detecta récords contra el historial', () => {
    const result = sessionPrs(history, saved([{ n: 1, kg: 45, reps: 6 }]), exercises);
    expect(result).toHaveLength(1);
    expect(result[0]?.exerciseName).toBe('Press');
    expect(result[0]?.kinds).toContain('weight');
  });

  it('sin superar nada, o sin historial, no hay récords', () => {
    expect(sessionPrs(history, saved([{ n: 1, kg: 30, reps: 5 }]), exercises)).toEqual([]);
    expect(sessionPrs({}, saved([{ n: 1, kg: 100, reps: 5 }]), exercises)).toEqual([]);
  });
});

describe('nextSetDetail', () => {
  const ex = (id: string, name: string, sets: [boolean, number, number][]) => ({
    exercise: { id, name },
    sets: sets.map(([isCompleted, weightKg, reps]) => ({ isCompleted, weightKg, reps })),
  });

  it('muestra ejercicio, peso y reps de la serie pendiente', () => {
    const list = [ex('1', 'Press', [[true, 40, 8], [false, 42.5, 6]]), ex('2', 'Jalón', [[false, 50, 10]])];
    expect(nextSetDetail(list, '1')).toBe('Press · 42.5 × 6');
  });

  it('pasa al ejercicio siguiente, da la vuelta y convierte a lb', () => {
    const list = [ex('1', 'Press', [[false, 45.3592, 5]]), ex('2', 'Jalón', [[true, 50, 10]])];
    expect(nextSetDetail(list, '2', 'lb')).toBe('Press · 100 × 5');
  });

  it('null si no queda nada', () => {
    expect(nextSetDetail([ex('1', 'Press', [[true, 40, 8]])], '1')).toBeNull();
    expect(nextSetDetail([], null)).toBeNull();
  });
});
