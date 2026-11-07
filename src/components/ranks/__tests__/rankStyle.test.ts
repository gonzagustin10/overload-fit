import { RANK_TIERS } from '../../../utils/rankings';
import { hexagonPoints, kgToNextRank, rankColorAt, rankStyleAt, RANK_STYLES } from '../rankStyle';

describe('rankStyle', () => {
  it('tiene estilo para cada uno de los rangos reales', () => {
    expect(Object.keys(RANK_STYLES).sort()).toEqual(RANK_TIERS.map((t) => t.key).sort());
    RANK_TIERS.forEach((_, i) => expect(rankStyleAt(i).ring).toMatch(/^#[0-9a-f]{6}$/));
  });

  it('acota índices fuera de rango', () => {
    expect(rankColorAt(-3)).toBe(rankColorAt(0));
    expect(rankColorAt(99)).toBe(rankColorAt(RANK_TIERS.length - 1));
  });

  it('dibuja el hexágono de v0', () => {
    expect(hexagonPoints(100)).toBe('50,0 93,25 93,75 50,100 7,75 7,25');
  });

  it('calcula lo que falta para el siguiente rango', () => {
    expect(kgToNextRank(100, { requiredOneRepMaxKg: 112.6 })).toBe(12.6);
    expect(kgToNextRank(120, { requiredOneRepMaxKg: 110 })).toBe(0);
    expect(kgToNextRank(100, null)).toBeNull();
  });
});
