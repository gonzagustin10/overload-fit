import { computeConsistency } from '../consistency';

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
