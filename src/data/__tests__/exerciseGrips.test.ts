import { SEED_EXERCISES } from '../../db/seedExercises';
import { clampGrip, getGripOptions } from '../exerciseGrips';

const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const catalog = (n: number) => ({ id: id(n), isCustom: false });

describe('getGripOptions', () => {
  it('el jalón al pecho admite orientación y ancho', () => {
    expect(getGripOptions(catalog(7))).toEqual({
      types: ['pronated', 'supinated', 'neutral'],
      widths: ['narrow', 'medium', 'wide'],
    });
  });

  it('el press de banca con barra solo varía el ancho', () => {
    expect(getGripOptions(catalog(1))).toEqual({ types: [], widths: ['narrow', 'medium', 'wide'] });
  });

  it('el peso muerto ofrece prono y mixto', () => {
    expect(getGripOptions(catalog(42))?.types).toEqual(['pronated', 'mixed']);
  });

  it('los ejercicios donde el agarre no cambia nada no lo ofrecen', () => {
    expect(getGripOptions(catalog(28))).toBeNull(); // Prensa de piernas
    expect(getGripOptions(catalog(41))).toBeNull(); // Plancha
  });

  it('los ejercicios propios ofrecen todas las opciones', () => {
    const options = getGripOptions({ id: 'cualquier-uuid', isCustom: true });
    expect(options?.types).toHaveLength(4);
    expect(options?.widths).toHaveLength(3);
  });

  it('un id que no es del catálogo ni propio no ofrece agarre', () => {
    expect(getGripOptions({ id: 'cualquier-uuid', isCustom: false })).toBeNull();
  });

  it('todos los ejercicios con agarre existen en el catálogo base', () => {
    const withGrip = SEED_EXERCISES.filter((e) => getGripOptions({ id: e.id, isCustom: false }) !== null);
    expect(withGrip.length).toBeGreaterThan(20);
    for (const e of withGrip) {
      const options = getGripOptions({ id: e.id, isCustom: false });
      expect(options && (options.types.length > 0 || options.widths.length > 0)).toBe(true);
    }
  });
});

describe('clampGrip', () => {
  const jalon = getGripOptions(catalog(7));
  const pressBanca = getGripOptions(catalog(1));

  it('conserva lo que el ejercicio admite', () => {
    expect(clampGrip({ grip: 'supinated', gripWidth: 'wide' }, jalon)).toEqual({ grip: 'supinated', gripWidth: 'wide' });
  });

  it('descarta lo que no admite (Supino no existe en un press de banca)', () => {
    expect(clampGrip({ grip: 'supinated', gripWidth: 'wide' }, pressBanca)).toEqual({ grip: null, gripWidth: 'wide' });
  });

  it('sin opciones queda sin agarre', () => {
    expect(clampGrip({ grip: 'supinated', gripWidth: 'wide' }, null)).toEqual({ grip: null, gripWidth: null });
  });
});
