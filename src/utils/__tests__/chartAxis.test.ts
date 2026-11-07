import { axisTicks, formatAxisDate } from '../chartAxis';

const DAY = 86_400_000;

describe('chartAxis', () => {
  it('formatea día y mes en rangos cortos y solo mes en largos', () => {
    const t = new Date(2026, 9, 12).getTime();
    expect(formatAxisDate(t, 30 * DAY)).toBe('12 oct');
    expect(formatAxisDate(t, 180 * DAY)).toBe('oct');
  });

  it('reparte ticks equiespaciados incluyendo extremos', () => {
    expect(axisTicks(0, 100, 3)).toEqual([0, 50, 100]);
  });

  it('con un solo punto o rango nulo devuelve un tick', () => {
    expect(axisTicks(5, 5, 3)).toEqual([5]);
    expect(axisTicks(0, 10, 1)).toEqual([0]);
  });
});
