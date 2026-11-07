import { RANK_TIERS, type RankTier } from '../../utils/rankings';

/**
 * Estilo visual de cada rango. Los cinco primeros siguen la paleta de v0 (Principiante, Novato,
 * Intermedio, Avanzado, Élite → Hierro, Bronce, Plata, Oro y el último); la app tiene 7 rangos,
 * así que Platino y Diamante se suman con el mismo criterio: degradé diagonal claro → oscuro,
 * texto de alto contraste y un color de anillo para barras y nombres.
 */
export interface RankStyle {
  /** Extremos del degradé diagonal (145°) de la insignia. */
  from: string;
  to: string;
  /** Color del número de nivel dentro de la insignia. */
  fg: string;
  /** Color de acento: barras, nombre del rango, halo. */
  ring: string;
}

export const RANK_STYLES: Record<RankTier['key'], RankStyle> = {
  iron: { from: '#71717a', to: '#3f3f46', fg: '#f4f4f5', ring: '#71717a' },
  bronze: { from: '#d08a52', to: '#7a4520', fg: '#fff7ed', ring: '#c27a44' },
  silver: { from: '#e4e8ee', to: '#8b95a3', fg: '#18181b', ring: '#b8c0cc' },
  gold: { from: '#ffd76a', to: '#c28a00', fg: '#1c1400', ring: '#f5b83d' },
  platinum: { from: '#7ee8da', to: '#16877c', fg: '#03211e', ring: '#2bb3a6' },
  diamond: { from: '#8cc0ff', to: '#2563d6', fg: '#04122b', ring: '#3f8cff' },
  elite: { from: '#ff9a5a', to: '#ff4d00', fg: '#1a0a00', ring: '#ff6b1a' },
};

const clampIndex = (tierIndex: number) => Math.min(Math.max(Math.trunc(tierIndex), 0), RANK_TIERS.length - 1);

export function rankStyleAt(tierIndex: number): RankStyle {
  const key = RANK_TIERS[clampIndex(tierIndex)]?.key ?? 'iron';
  return RANK_STYLES[key];
}

/** Color de acento del rango (equivale a `rankColor` de v0). */
export const rankColorAt = (tierIndex: number): string => rankStyleAt(tierIndex).ring;

/**
 * Vértices del hexágono de la insignia, igual al clipPath de v0:
 * polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%).
 */
export function hexagonPoints(size: number): string {
  const pts: [number, number][] = [
    [0.5, 0],
    [0.93, 0.25],
    [0.93, 0.75],
    [0.5, 1],
    [0.07, 0.75],
    [0.07, 0.25],
  ];
  return pts.map(([x, y]) => `${+(x * size).toFixed(2)},${+(y * size).toFixed(2)}`).join(' ');
}

/** Cuánto 1RM falta (en kg) para el siguiente rango; null si ya está en el máximo. */
export function kgToNextRank(oneRepMaxKg: number, next: { requiredOneRepMaxKg: number } | null): number | null {
  if (!next) return null;
  return Math.max(0, Math.round((next.requiredOneRepMaxKg - oneRepMaxKg) * 10) / 10);
}
