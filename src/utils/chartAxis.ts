const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const DAY_MS = 86_400_000;

/** Fecha corta para el eje X: "12 oct" en rangos cortos (hasta ~2 meses), "oct" en rangos largos. */
export function formatAxisDate(epochMs: number, spanMs: number): string {
  const d = new Date(epochMs);
  return spanMs <= 62 * DAY_MS ? `${d.getDate()} ${MONTHS[d.getMonth()] ?? ''}` : (MONTHS[d.getMonth()] ?? '');
}

/** Hasta `count` posiciones X equiespaciadas entre min y max (ambos incluidos). Con un solo punto, una sola. */
export function axisTicks(minX: number, maxX: number, count: number): number[] {
  if (count <= 1 || maxX <= minX) return [minX];
  return Array.from({ length: count }, (_, i) => minX + ((maxX - minX) * i) / (count - 1));
}
