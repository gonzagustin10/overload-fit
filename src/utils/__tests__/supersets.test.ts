import {
  isLinkedWithNext,
  normalizeSupersetGroups,
  shouldRestAfterSet,
  supersetLabel,
  toggleLinkWithNext,
} from '../supersets';

const ex = (supersetGroup: number | null, name = '') => ({ name, supersetGroup });
const groups = (list: readonly { supersetGroup?: number | null }[]) => list.map((e) => e.supersetGroup ?? null);

describe('toggleLinkWithNext', () => {
  it('une y separa ejercicios consecutivos, renumerando los grupos', () => {
    let list = [ex(null), ex(null), ex(null), ex(null)];
    list = toggleLinkWithNext(list, 2);
    expect(groups(list)).toEqual([null, null, 1, 1]);
    list = toggleLinkWithNext(list, 0);
    expect(groups(list)).toEqual([1, 1, 2, 2]);
    list = toggleLinkWithNext(list, 1);
    expect(groups(list)).toEqual([1, 1, 1, 1]);
    expect(isLinkedWithNext(list, 3)).toBe(false);

    list = toggleLinkWithNext(list, 1);
    expect(groups(list)).toEqual([1, 1, 2, 2]);
  });

  it('el último no se puede unir con un siguiente', () => {
    expect(groups(toggleLinkWithNext([ex(null), ex(null)], 1))).toEqual([null, null]);
  });
});

describe('normalizeSupersetGroups', () => {
  it('separa grupos partidos y suelta los que quedaron solos', () => {
    // Se movió un ejercicio al medio de la superserie 1.
    expect(groups(normalizeSupersetGroups([ex(1), ex(null), ex(1), ex(3), ex(3)]))).toEqual([null, null, null, 1, 1]);
  });

  it('conserva la referencia de los que no cambian', () => {
    const list = [ex(null), ex(1), ex(1)];
    const normalized = normalizeSupersetGroups(list);
    expect(normalized[0]).toBe(list[0]);
    expect(normalized[1]).toBe(list[1]);
  });
});

describe('shouldRestAfterSet', () => {
  const session = (a: boolean[], b: boolean[]) => [
    { supersetGroup: 1, sets: a.map((isCompleted) => ({ isCompleted })) },
    { supersetGroup: 1, sets: b.map((isCompleted) => ({ isCompleted })) },
    { supersetGroup: null, sets: [{ isCompleted: false }] },
  ];

  it('dentro de la superserie no hay descanso hasta el último ejercicio', () => {
    expect(shouldRestAfterSet(session([true, false], [false, false]), 0)).toBe(false);
    expect(shouldRestAfterSet(session([true, false], [true, false]), 1)).toBe(true);
  });

  it('si el siguiente de la superserie ya terminó, se descansa', () => {
    expect(shouldRestAfterSet(session([true, true, true], [true, true]), 0)).toBe(true);
  });

  it('un ejercicio suelto siempre descansa', () => {
    expect(shouldRestAfterSet(session([], []), 2)).toBe(true);
  });

  it('etiqueta los grupos con letras', () => {
    expect([1, 2, 3].map(supersetLabel)).toEqual(['A', 'B', 'C']);
  });
});
