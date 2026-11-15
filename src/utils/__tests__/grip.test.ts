import {
  describeGrip,
  filterByGrip,
  gripKey,
  groupByGrip,
  hasGrip,
  NO_GRIP,
  sameGrip,
  toGripSelection,
  toGripType,
  toGripWidth,
} from '../grip';

describe('describeGrip', () => {
  it('une orientación y ancho', () => {
    expect(describeGrip({ grip: 'supinated', gripWidth: 'wide' })).toBe('Supino · Ancho');
  });
  it('describe solo lo que está especificado', () => {
    expect(describeGrip({ grip: 'pronated', gripWidth: null })).toBe('Prono');
    expect(describeGrip({ grip: null, gripWidth: 'narrow' })).toBe('Cerrado');
  });
  it('devuelve null sin agarre', () => {
    expect(describeGrip(NO_GRIP)).toBeNull();
    expect(describeGrip(undefined)).toBeNull();
    expect(describeGrip(null)).toBeNull();
  });
});

describe('sameGrip / hasGrip', () => {
  it('trata los campos omitidos como "sin especificar"', () => {
    expect(sameGrip({}, NO_GRIP)).toBe(true);
    expect(sameGrip({ grip: 'neutral' }, { grip: 'neutral', gripWidth: null })).toBe(true);
  });
  it('distingue orientación y ancho', () => {
    expect(sameGrip({ grip: 'supinated', gripWidth: 'wide' }, { grip: 'supinated', gripWidth: 'medium' })).toBe(false);
    expect(sameGrip({ grip: 'supinated', gripWidth: null }, NO_GRIP)).toBe(false);
  });
  it('hasGrip detecta cualquiera de los dos campos', () => {
    expect(hasGrip(NO_GRIP)).toBe(false);
    expect(hasGrip({ grip: null, gripWidth: 'wide' })).toBe(true);
    expect(hasGrip({ grip: 'mixed', gripWidth: null })).toBe(true);
  });
});

describe('conversión tolerante', () => {
  it('descarta valores desconocidos (p. ej. de una versión más nueva de la app)', () => {
    expect(toGripType('supinated')).toBe('supinated');
    expect(toGripType('hook')).toBeNull();
    expect(toGripType(3)).toBeNull();
    expect(toGripWidth('wide')).toBe('wide');
    expect(toGripWidth('huge')).toBeNull();
    expect(toGripWidth(undefined)).toBeNull();
  });
  it('toGripSelection completa los campos faltantes', () => {
    expect(toGripSelection({ grip: 'neutral' })).toEqual({ grip: 'neutral', gripWidth: null });
    expect(toGripSelection(undefined)).toEqual(NO_GRIP);
  });
});

describe('filterByGrip / groupByGrip / gripKey', () => {
  const sets = [
    { id: 1, grip: 'supinated' as const, gripWidth: 'wide' as const },
    { id: 2, grip: null, gripWidth: null },
    { id: 3, grip: 'supinated' as const, gripWidth: 'wide' as const },
    { id: 4 },
  ];

  it('filtra por el mismo agarre', () => {
    expect(filterByGrip(sets, { grip: 'supinated', gripWidth: 'wide' }).map((s) => s.id)).toEqual([1, 3]);
    expect(filterByGrip(sets, NO_GRIP).map((s) => s.id)).toEqual([2, 4]);
  });
  it('agrupa conservando el orden de aparición', () => {
    expect(groupByGrip(sets).map((group) => group.map((s) => s.id))).toEqual([[1, 3], [2, 4]]);
  });
  it('la clave distingue combinaciones', () => {
    expect(gripKey({ grip: 'pronated', gripWidth: 'narrow' })).not.toBe(gripKey({ grip: 'pronated', gripWidth: 'wide' }));
    expect(gripKey(NO_GRIP)).toBe(gripKey({}));
  });
});
