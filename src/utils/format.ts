import type { ISODateString, WeightUnit } from '../types/types';
import { toDisplayWeight } from './units';

/** 75 → "1:15" · 3725 → "1:02:05" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
}

/** Reloj fijo HH:MM:SS. 3725 → "01:02:05" */
export function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
}

/** Formatea un peso (guardado en kg) en la unidad del usuario, sin ceros de más: 42.5 → "42.5", 40 → "40". */
export function formatWeight(kg: number, unit: WeightUnit = 'kg'): string {
  return String(toDisplayWeight(kg, unit));
}

/**
 * Interpreta lo que el usuario escribe en un input numérico.
 * Acepta coma o punto decimal (teclados en español). null → todavía no es un número válido.
 */
export function parseNumericInput(text: string, { decimals }: { decimals: boolean }): number | null {
  const normalized = text.trim().replace(',', '.');
  const pattern = decimals ? /^\d+(\.\d{0,2})?$/ : /^\d+$/;
  if (!pattern.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** Duración entre dos fechas en minutos, redondeada. */
export function minutesBetween(start: ISODateString, end: ISODateString): number {
  return Math.max(0, Math.round((Date.parse(end) - Date.parse(start)) / 60_000));
}

/** "sáb 11 oct" en la zona horaria del dispositivo. */
export function formatShortDate(iso: ISODateString): string {
  return new Date(iso).toLocaleDateString('es-AR', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
}

/** 12500 → "12.500 kg" (o en lb si es la unidad del usuario). */
export function formatKg(kg: number, unit: WeightUnit = 'kg'): string {
  return `${toDisplayWeight(kg, unit).toLocaleString('es-AR', { maximumFractionDigits: 1 })} ${unit}`;
}

/** Minúsculas y sin acentos, para búsquedas ("Jalón" coincide con "jalon"). */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
