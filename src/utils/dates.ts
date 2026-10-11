import type { ISODateString } from '../types/types';

/**
 * Timestamp actual en ISO-8601 UTC con milisegundos (ej. 2026-10-11T03:00:40.753Z).
 * Mismo formato que los DEFAULT del esquema SQLite y comparable con timestamptz de Supabase.
 * No usar CURRENT_TIMESTAMP de SQLite: devuelve 'YYYY-MM-DD HH:MM:SS', otro formato,
 * y rompería las comparaciones de texto por updated_at del sync.
 */
export const nowISO = (): ISODateString => new Date().toISOString();
