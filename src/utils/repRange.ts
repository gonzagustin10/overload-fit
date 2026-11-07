export const MAX_REP_TARGET = 50;

export type RepRangeResult = { ok: true; min: number; max: number } | { ok: false; error: string };

/**
 * Interpreta el "Reps objetivo" que escribe el usuario: "8" (min = max) o "8-10".
 * Acepta guion corto, medio o largo y espacios. Valida min >= 1, max >= min y un tope razonable.
 */
export function parseRepRange(text: string): RepRangeResult {
  const clean = text.trim().replace(/[–—]/g, '-').replace(/\s+/g, '');
  const match = /^(\d{1,3})(?:-(\d{1,3}))?$/.exec(clean);
  if (!match) return { ok: false, error: 'Escribí las reps como "8" o "8-10".' };
  const min = Number(match[1]);
  const max = match[2] === undefined ? min : Number(match[2]);
  if (min < 1) return { ok: false, error: 'El mínimo de reps tiene que ser al menos 1.' };
  if (max < min) return { ok: false, error: 'El máximo no puede ser menor que el mínimo.' };
  if (max > MAX_REP_TARGET) return { ok: false, error: `El máximo es ${MAX_REP_TARGET} reps.` };
  return { ok: true, min, max };
}

/** 8, 8 → "8"; 8, 10 → "8-10". */
export function formatRepRange(min: number, max: number): string {
  return min === max ? String(min) : `${min}-${max}`;
}
