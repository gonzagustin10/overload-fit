import type { ISODateString } from '../types/types';

/**
 * Timestamp actual en ISO-8601 UTC con milisegundos (ej. 2026-10-11T03:00:40.753Z).
 * Mismo formato que los DEFAULT del esquema SQLite y comparable con timestamptz de Supabase.
 * No usar CURRENT_TIMESTAMP de SQLite: devuelve 'YYYY-MM-DD HH:MM:SS', otro formato,
 * y rompería las comparaciones de texto por updated_at del sync.
 */
export const nowISO = (): ISODateString => new Date().toISOString();

const TIMESTAMP_PATTERN =
  /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.(\d+))?(Z|[+-]\d{2}(?::?\d{2})?)?$/i;

/**
 * Convierte un timestamp de Postgres (ej. "2026-10-11 10:00:00.123456+00" o
 * "2026-10-11T10:00:00.123456+00:00") al formato canónico de `nowISO()`.
 * Se parsea a mano porque no todos los motores JS (Hermes) aceptan microsegundos.
 */
export function normalizeTimestamp(value: string): ISODateString {
  const match = TIMESTAMP_PATTERN.exec(value.trim());
  if (!match) throw new Error(`Timestamp inválido: ${value}`);

  const [, date, time, fraction = '', zone = 'Z'] = match;
  const millis = fraction.padEnd(3, '0').slice(0, 3);
  let offset = zone.toUpperCase();
  if (offset !== 'Z') {
    const digits = offset.slice(1).replace(':', '').padEnd(4, '0');
    offset = `${offset[0]}${digits.slice(0, 2)}:${digits.slice(2, 4)}`;
  }

  const time_ = Date.parse(`${date}T${time}.${millis}${offset}`);
  if (Number.isNaN(time_)) throw new Error(`Timestamp inválido: ${value}`);
  return new Date(time_).toISOString();
}
