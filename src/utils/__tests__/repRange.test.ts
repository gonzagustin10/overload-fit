import { formatRepRange, parseRepRange } from '../repRange';

describe('parseRepRange', () => {
  it('interpreta un rango y un valor único', () => {
    expect(parseRepRange('8-10')).toEqual({ ok: true, min: 8, max: 10 });
    expect(parseRepRange(' 8 – 10 ')).toEqual({ ok: true, min: 8, max: 10 });
    expect(parseRepRange('12')).toEqual({ ok: true, min: 12, max: 12 });
  });

  it('rechaza formatos inválidos', () => {
    for (const bad of ['', 'abc', '8-', '-8', '8-10-12', '8,5']) {
      expect(parseRepRange(bad).ok).toBe(false);
    }
  });

  it('exige min >= 1 y max >= min', () => {
    expect(parseRepRange('0')).toMatchObject({ ok: false });
    expect(parseRepRange('0-5')).toMatchObject({ ok: false });
    expect(parseRepRange('10-8')).toMatchObject({
      ok: false,
      error: expect.stringContaining('menor'),
    });
  });

  it('limita el máximo', () => {
    expect(parseRepRange('10-51').ok).toBe(false);
    expect(parseRepRange('10-50').ok).toBe(true);
  });
});

describe('formatRepRange', () => {
  it('colapsa min = max', () => {
    expect(formatRepRange(8, 8)).toBe('8');
    expect(formatRepRange(8, 10)).toBe('8-10');
  });
});
