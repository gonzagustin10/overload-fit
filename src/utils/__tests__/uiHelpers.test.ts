import { normalizeTimestamp } from '../dates';
import { formatDuration, minutesBetween, normalizeSearch } from '../format';
import { getNextSplitDay } from '../nextSplitDay';

describe('normalizeTimestamp', () => {
  it('convierte formatos de Postgres al ISO canónico con milisegundos', () => {
    expect(normalizeTimestamp('2026-10-11T10:00:00.123456+00:00')).toBe('2026-10-11T10:00:00.123Z');
    expect(normalizeTimestamp('2026-10-11 10:00:00+00')).toBe('2026-10-11T10:00:00.000Z');
    expect(normalizeTimestamp('2026-10-11T07:00:00.5-03:00')).toBe('2026-10-11T10:00:00.500Z');
    expect(normalizeTimestamp('2026-10-11T10:00:00.123Z')).toBe('2026-10-11T10:00:00.123Z');
  });

  it('rechaza valores que no son fechas', () => {
    expect(() => normalizeTimestamp('ayer')).toThrow('Timestamp inválido');
  });
});

describe('getNextSplitDay', () => {
  const days = [
    { id: 'b', dayOrder: 1 },
    { id: 'a', dayOrder: 0 },
    { id: 'c', dayOrder: 2 },
  ];

  it('arranca por el primer día sin historial o si el último no es de este split', () => {
    expect(getNextSplitDay(days, null)?.id).toBe('a');
    expect(getNextSplitDay(days, 'otro-split')?.id).toBe('a');
  });

  it('sigue el orden y vuelve a empezar al terminar el ciclo', () => {
    expect(getNextSplitDay(days, 'a')?.id).toBe('b');
    expect(getNextSplitDay(days, 'c')?.id).toBe('a');
  });

  it('devuelve null si el split no tiene días', () => {
    expect(getNextSplitDay([], null)).toBeNull();
  });
});

describe('format', () => {
  it('formatea duraciones', () => {
    expect(formatDuration(75)).toBe('1:15');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(-3)).toBe('0:00');
  });

  it('calcula minutos entre fechas', () => {
    expect(minutesBetween('2026-10-11T10:00:00.000Z', '2026-10-11T11:05:20.000Z')).toBe(65);
  });

  it('normaliza búsquedas sin acentos ni mayúsculas', () => {
    expect(normalizeSearch('  Jalón al PECHO ')).toBe('jalon al pecho');
  });
});
