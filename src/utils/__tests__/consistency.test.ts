import {
  buildMonthGrid,
  canGoToNextMonth,
  computeConsistency,
  countTrainingDaysInMonth,
  dayIntensity,
  groupActivityByDay,
  monthOf,
  shiftMonth,
} from '../consistency';

describe('computeConsistency', () => {
  // 2026-10-23 es viernes.
  const today = '2026-10-23';

  it('cuenta días entrenados y promedio semanal del período', () => {
    const result = computeConsistency(['2026-10-23', '2026-10-21', '2026-10-21', '2026-10-01', '2026-09-01'], '1m', today);
    expect(result).toMatchObject({ totalDays: 30, trainedDays: 3 });
    expect(result.perWeek).toBe(0.7);
  });

  it('arma semanas completas de lunes a domingo, marcando lo que queda fuera', () => {
    const { weeks } = computeConsistency(['2026-10-23'], '1m', today);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks[0]?.[0]?.date).toBe('2026-09-21'); // lunes de la semana del 24/9 (primer día)
    expect(weeks[0]?.[2]).toMatchObject({ date: '2026-09-23', outside: true });
    expect(weeks[0]?.[3]).toMatchObject({ date: '2026-09-24', outside: false });

    const last = weeks[weeks.length - 1];
    expect(last?.[4]).toMatchObject({ date: '2026-10-23', trained: true, outside: false });
    expect(last?.[5]).toMatchObject({ date: '2026-10-24', outside: true });
  });
});

describe('heatmap mensual', () => {
  const today = '2026-10-23';

  it('arma la grilla L–D del mes con relleno de meses vecinos', () => {
    const weeks = buildMonthGrid({ year: 2026, month: 9 }, today);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks).toHaveLength(5);
    // 1/10/2026 es jueves: la primera fila empieza el lunes 28/9.
    expect(weeks[0]?.[0]).toMatchObject({ date: '2026-09-28', inMonth: false });
    expect(weeks[0]?.[3]).toMatchObject({ date: '2026-10-01', inMonth: true });
    // 31/10 es sábado.
    expect(weeks[4]?.[5]).toMatchObject({ date: '2026-10-31', inMonth: true, future: true });
    expect(weeks[4]?.[6]).toMatchObject({ date: '2026-11-01', inMonth: false });
    expect(weeks[3]?.[4]).toMatchObject({ date: '2026-10-23', future: false });
  });

  it('un mes de lunes a domingo exacto no agrega relleno', () => {
    const feb = buildMonthGrid({ year: 2027, month: 1 }, '2027-03-01'); // 1/2/2027 lunes, 28/2 domingo
    expect(feb).toHaveLength(4);
    expect(feb.flat().every((c) => c.inMonth)).toBe(true);
  });

  it('cruza de año al cambiar de mes y no pasa del mes actual', () => {
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 });
    expect(shiftMonth({ year: 2025, month: 11 }, 1)).toEqual({ year: 2026, month: 0 });
    expect(shiftMonth({ year: 2026, month: 5 }, -14)).toEqual({ year: 2025, month: 3 });
    expect(canGoToNextMonth({ year: 2026, month: 9 }, today)).toBe(false);
    expect(canGoToNextMonth({ year: 2026, month: 8 }, today)).toBe(true);
    expect(monthOf('2026-10-23')).toEqual({ year: 2026, month: 9 });
  });

  it('calcula la intensidad por sesiones y volumen', () => {
    expect(dayIntensity(undefined, 1000)).toBe(0);
    expect(dayIntensity({ sessions: 1, volumeKg: 0 }, 0)).toBe(1);
    expect(dayIntensity({ sessions: 1, volumeKg: 200 }, 1000)).toBe(1);
    expect(dayIntensity({ sessions: 1, volumeKg: 500 }, 1000)).toBe(2);
    expect(dayIntensity({ sessions: 1, volumeKg: 1000 }, 1000)).toBe(3);
    expect(dayIntensity({ sessions: 2, volumeKg: 1000 }, 1000)).toBe(4);
    expect(dayIntensity({ sessions: 3, volumeKg: 200 }, 1000)).toBe(2);
  });

  it('agrupa sesiones por día', () => {
    const days = groupActivityByDay(
      [
        { startedAt: 'a', volumeKg: 100 },
        { startedAt: 'a', volumeKg: 50 },
        { startedAt: 'b', volumeKg: 10 },
      ],
      (iso) => (iso === 'a' ? '2026-10-01' : '2026-10-02'),
    );
    expect(days.get('2026-10-01')).toEqual({ sessions: 2, volumeKg: 150 });
    expect(days.get('2026-10-02')).toEqual({ sessions: 1, volumeKg: 10 });
  });
});

describe('countTrainingDaysInMonth', () => {
  it('cuenta días distintos del mes, sin repetidos ni futuros', () => {
    const days = ['2026-09-30', '2026-10-01', '2026-10-01', '2026-10-05', '2026-10-25'] as const;
    expect(countTrainingDaysInMonth(days, { year: 2026, month: 9 }, '2026-10-23')).toBe(2);
    expect(countTrainingDaysInMonth(days, { year: 2026, month: 8 }, '2026-10-23')).toBe(1);
    expect(countTrainingDaysInMonth([], { year: 2026, month: 9 }, '2026-10-23')).toBe(0);
  });
});
