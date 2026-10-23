import type { WeightUnit } from '../types/types';

/**
 * En la DB todo se guarda en kg. La unidad del usuario solo cambia cómo se muestra y se
 * carga el peso: se convierte al leer del input y al mostrar.
 */
export const LB_PER_KG = 2.2046226218;

const round = (value: number, decimals: number): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

/**
 * kg → número a mostrar. En lb se redondea a 0,1: un peso cargado en lb vuelve igual aunque
 * en kg se guarde con 2 decimales (135 lb → 61,23 kg → 135 lb).
 */
export function toDisplayWeight(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? round(kg, 2) : round(kg * LB_PER_KG, 1);
}

/** Número cargado por el usuario → kg (2 decimales, como la columna de Supabase). */
export function fromDisplayWeight(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? round(value, 2) : round(value / LB_PER_KG, 2);
}

/** 1 lb y 1 kg no son pasos cómodos: en lb los incrementos van de a placas de 5/10 lb. */
export function defaultIncrementForUnit(incrementKg: number, unit: WeightUnit): number {
  if (unit === 'kg') return incrementKg;
  return (incrementKg >= 5 ? 10 : 5) / LB_PER_KG;
}
