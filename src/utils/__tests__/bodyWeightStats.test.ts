import type { BodyWeightLog } from '../../types/types';
import { filterByPeriod, summarizeWeights } from '../bodyWeightStats';
import { addDays, isLocalDate, toLocalDate } from '../dates';

const log = (loggedOn: string, weightKg: number): BodyWeightLog => ({
  id: loggedOn,
  userId: 'u',
  loggedOn,
  weightKg,
  createdAt: '',
  updatedAt: '',
  deletedAt: null,
});

describe('fechas locales', () => {
  it('suma días cruzando meses y años', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('valida el formato y que la fecha exista', () => {
    expect(isLocalDate('2026-10-23')).toBe(true);
    expect(isLocalDate('2026-02-30')).toBe(false);
    expect(isLocalDate('23/10/2026')).toBe(false);
  });

  it('toma el día local, no el UTC', () => {
    expect(toLocalDate(new Date(2026, 9, 23, 23, 30))).toBe('2026-10-23');
  });
});

describe('filterByPeriod', () => {
  const logs = [log('2026-10-20', 80), log('2026-09-01', 82), log('2025-10-01', 85)];

  it('deja solo los registros del período', () => {
    expect(filterByPeriod(logs, '1m', '2026-10-23').map((l) => l.loggedOn)).toEqual(['2026-10-20']);
    expect(filterByPeriod(logs, '3m', '2026-10-23')).toHaveLength(2);
    expect(filterByPeriod(logs, 'all', '2026-10-23')).toHaveLength(3);
  });
});

describe('summarizeWeights', () => {
  it('calcula actual, mínimo, máximo y cambio desde el primero del período', () => {
    expect(summarizeWeights([log('2026-10-20', 79.4), log('2026-10-10', 81), log('2026-10-01', 80)])).toEqual({
      latestKg: 79.4,
      minKg: 79.4,
      maxKg: 81,
      changeKg: -0.6,
      count: 3,
    });
  });

  it('sin registros devuelve null', () => {
    expect(summarizeWeights([])).toBeNull();
  });
});
