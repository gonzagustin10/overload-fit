const MONTHS: Readonly<Record<string, number>> = {
  jan: 0, ene: 0,
  feb: 1,
  mar: 2,
  apr: 3, abr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7, ago: 7,
  sep: 8, set: 8,
  oct: 9,
  nov: 10,
  dec: 11, dic: 11,
};

const valid = (date: Date): Date | null => (Number.isNaN(date.getTime()) ? null : date);

/** Fecha local; null si algún componente está fuera de rango (new Date lo "corregiría" en silencio). */
function localDate(year: number, month: number, day: number, hour: number, minute: number, second: number): Date | null {
  const date = new Date(year, month, day, hour, minute, second);
  const same =
    date.getFullYear() === year &&
    date.getMonth() === month &&
    date.getDate() === day &&
    date.getHours() === hour &&
    date.getMinutes() === minute &&
    date.getSeconds() === second;
  return same ? date : null;
}

/**
 * Fecha de un archivo exportado. Sin zona horaria se toma como hora local del teléfono (es lo
 * que el usuario vio en la app de origen). Acepta:
 * - "2023-03-20 10:56:00" y "2023-03-20T10:56:00" (con o sin Z / desfase)
 * - "20 Mar 2023, 10:56" (Hevy), con meses en inglés o español
 * null si no se reconoce.
 */
export function parseImportedDate(value: string): Date | null {
  const text = value.trim();
  if (text === '') return null;

  const iso = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(text);
  if (iso) {
    const [, year, month, day, hour, minute, second = '0', zone] = iso;
    if (zone) {
      const offset = zone.toUpperCase() === 'Z' ? 'Z' : `${zone.slice(0, 3)}:${zone.replace(':', '').slice(3, 5)}`;
      return valid(new Date(`${year}-${month}-${day}T${hour}:${minute}:${second.padStart(2, '0')}${offset}`));
    }
    return localDate(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
  }

  const onlyDate = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (onlyDate) return localDate(Number(onlyDate[1]), Number(onlyDate[2]) - 1, Number(onlyDate[3]), 12, 0, 0);

  const hevy = /^(\d{1,2})\s+([A-Za-zÀ-ÿ]{3,})\.?\s+(\d{4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (hevy) {
    const [, day, monthName, year, hour, minute, second = '0'] = hevy;
    const month = MONTHS[(monthName as string).slice(0, 3).toLowerCase()];
    if (month === undefined) return null;
    return localDate(Number(year), month, Number(day), Number(hour), Number(minute), Number(second));
  }
  return null;
}

/** "1h 5m" → 3900 · "45m" → 2700 · "1:05:00" → 3900 · "90 s" → 90. null si no se reconoce. */
export function parseDurationSeconds(value: string): number | null {
  const text = value.trim().toLowerCase();
  if (text === '') return null;

  const clock = /^(\d+):(\d{2})(?::(\d{2}))?$/.exec(text);
  if (clock) return Number(clock[1]) * 3600 + Number(clock[2]) * 60 + Number(clock[3] ?? 0);

  const parts = /^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m(?:in)?)?\s*(?:(\d+)\s*s)?$/.exec(text);
  if (parts && (parts[1] || parts[2] || parts[3])) {
    return Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0);
  }
  return null;
}
