/** Milisegundos que faltan para la medianoche local (fin del día). Respeta cambios de horario. */
export function msUntilMidnight(now: Date = new Date()): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return Math.max(0, midnight.getTime() - now.getTime());
}

/** "6 h" si falta al menos una hora (se redondea hacia abajo); si no, "45 min". */
export function formatTimeLeftToday(now: Date = new Date()): string {
  const minutes = Math.max(1, Math.floor(msUntilMidnight(now) / 60_000));
  if (minutes >= 60) return `${Math.floor(minutes / 60)} h`;
  return `${minutes} min`;
}
