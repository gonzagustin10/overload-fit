import { computeStreak } from '../streak';

describe('computeStreak', () => {
  it('sin entrenamientos no hay racha', () => {
    expect(computeStreak([], '2026-10-23')).toEqual({
      currentDays: 0,
      trainedDays: 0,
      bestDays: 0,
      status: 'none',
      deadline: null,
    });
  });

  it('entrenar hoy cuenta un día', () => {
    expect(computeStreak(['2026-10-23'], '2026-10-23')).toMatchObject({
      currentDays: 1,
      trainedDays: 1,
      status: 'trained_today',
      deadline: '2026-10-26',
    });
  });

  it('dos días de descanso no la cortan y cuentan como días de racha', () => {
    // Lun, mié, sáb (con 1 y 2 días de descanso en el medio), hoy lunes siguiente.
    const info = computeStreak(['2026-10-19', '2026-10-21', '2026-10-24'], '2026-10-26');
    expect(info).toMatchObject({ currentDays: 8, trainedDays: 3, status: 'resting', deadline: '2026-10-27' });
  });

  it('el tercer día sin entrenar está en riesgo; el cuarto ya la perdió', () => {
    expect(computeStreak(['2026-10-20'], '2026-10-23')).toMatchObject({ status: 'at_risk', currentDays: 4 });
    expect(computeStreak(['2026-10-20'], '2026-10-24')).toMatchObject({ status: 'none', currentDays: 0, bestDays: 1 });
  });

  it('tres días de descanso cortan la racha: empieza una nueva', () => {
    const info = computeStreak(['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-07', '2026-10-08'], '2026-10-08');
    expect(info).toMatchObject({ currentDays: 2, trainedDays: 2, bestDays: 3 });
  });

  it('ignora repetidos y fechas futuras', () => {
    expect(computeStreak(['2026-10-23', '2026-10-23', '2026-10-30'], '2026-10-23')).toMatchObject({
      currentDays: 1,
      trainedDays: 1,
    });
  });

  it('cruza meses sin problemas', () => {
    expect(computeStreak(['2026-10-30', '2026-11-01'], '2026-11-01')).toMatchObject({ currentDays: 3 });
  });
});
