/** 72 → "1 h 12 min" · 58 → "58 min" · 60 → "1 h 00 min" (como el historial de v0). */
export function formatMinutes(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes));
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`;
}

/** "vie, 5 jun" → "Vie 5 jun": sin coma y con la primera letra en mayúscula. */
export function capitalizeDate(text: string): string {
  const clean = text.replace(',', '');
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}
