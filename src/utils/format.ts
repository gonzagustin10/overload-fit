import type { ISODateString } from '../types/types';

/** 75 → "1:15" · 3725 → "1:02:05" */
export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(s / 3600);
  const minutes = Math.floor((s % 3600) / 60);
  const seconds = s % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`;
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

/** 12500 → "12.500 kg" */
export function formatKg(kg: number): string {
  return `${kg.toLocaleString('es-AR', { maximumFractionDigits: 1 })} kg`;
}

/** Minúsculas y sin acentos, para búsquedas ("Jalón" coincide con "jalon"). */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}
