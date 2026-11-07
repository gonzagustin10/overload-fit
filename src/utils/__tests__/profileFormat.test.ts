import { formatMemberSince, getInitials, parseHeightCm } from '../profileFormat';

describe('getInitials', () => {
  it('toma primera y última palabra', () => {
    expect(getInitials('gonzalo pérez ruiz')).toBe('GR');
    expect(getInitials('Ana')).toBe('A');
  });
  it('sin nombre devuelve ?', () => {
    expect(getInitials('   ')).toBe('?');
  });
});

describe('formatMemberSince', () => {
  it('formatea mes y año', () => {
    expect(formatMemberSince(new Date(2026, 10, 7).toISOString())).toBe('noviembre 2026');
  });
  it('null o inválida → null', () => {
    expect(formatMemberSince(null)).toBeNull();
    expect(formatMemberSince('basura')).toBeNull();
  });
});

describe('parseHeightCm', () => {
  it('acepta 100–250', () => {
    expect(parseHeightCm('175')).toBe(175);
    expect(parseHeightCm('100')).toBe(100);
    expect(parseHeightCm('250')).toBe(250);
    expect(parseHeightCm('175,4')).toBe(175);
  });
  it('rechaza fuera de rango o no numérico', () => {
    expect(parseHeightCm('99')).toBeNull();
    expect(parseHeightCm('251')).toBeNull();
    expect(parseHeightCm('abc')).toBeNull();
    expect(parseHeightCm('')).toBeNull();
  });
});
