import { formatKg, formatWeight } from '../format';
import { defaultIncrementForUnit, fromDisplayWeight, LB_PER_KG, toDisplayWeight } from '../units';

describe('conversión kg / lb', () => {
  it('en kg no cambia el valor', () => {
    expect(toDisplayWeight(42.5, 'kg')).toBe(42.5);
    expect(fromDisplayWeight(42.5, 'kg')).toBe(42.5);
  });

  it('un peso cargado en lb vuelve igual tras guardarse en kg', () => {
    for (const lb of [45, 95, 135, 137.5, 225, 315, 405]) {
      expect(toDisplayWeight(fromDisplayWeight(lb, 'lb'), 'lb')).toBe(lb);
    }
  });

  it('convierte kg a lb redondeando a 0,1', () => {
    expect(toDisplayWeight(100, 'lb')).toBe(220.5);
    expect(toDisplayWeight(20, 'lb')).toBe(44.1);
  });

  it('formatea en la unidad del usuario', () => {
    expect(formatWeight(40)).toBe('40');
    expect(formatWeight(fromDisplayWeight(135, 'lb'), 'lb')).toBe('135');
    expect(formatKg(1000, 'lb')).toBe(`${(2204.6).toLocaleString('es-AR', { maximumFractionDigits: 1 })} lb`);
  });

  it('en lb los incrementos son de 5 o 10 lb', () => {
    expect(defaultIncrementForUnit(2.5, 'kg')).toBe(2.5);
    expect(defaultIncrementForUnit(2.5, 'lb') * LB_PER_KG).toBeCloseTo(5);
    expect(defaultIncrementForUnit(5, 'lb') * LB_PER_KG).toBeCloseTo(10);
  });
});
