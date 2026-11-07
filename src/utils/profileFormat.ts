import type { TrainingGoal } from '../store/useSettingsStore';

export const MIN_HEIGHT_CM = 100;
export const MAX_HEIGHT_CM = 250;

export const TRAINING_GOALS: readonly TrainingGoal[] = ['strength', 'hypertrophy', 'general'];

export const TRAINING_GOAL_LABELS: Record<TrainingGoal, string> = {
  strength: 'Fuerza',
  hypertrophy: 'Hipertrofia',
  general: 'General',
};

const MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
] as const;

/** Iniciales (máx. 2) para el avatar. Sin nombre: "?". */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = words[0] as string;
  const last = words.length > 1 ? (words[words.length - 1] as string) : '';
  return (first.charAt(0) + last.charAt(0)).toUpperCase();
}

/** "Miembro desde noviembre 2026". null si no hay fecha válida. */
export function formatMemberSince(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** Altura escrita por el usuario → cm entero entre 100 y 250. null si no es válida. */
export function parseHeightCm(text: string): number | null {
  const normalized = text.trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Math.round(Number(normalized));
  return value >= MIN_HEIGHT_CM && value <= MAX_HEIGHT_CM ? value : null;
}
