const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'] as const;
const MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
] as const;

/** "Domingo, 7 de noviembre" (sin depender de Intl, que varía entre motores). */
export function formatGreetingDate(date: Date = new Date()): string {
  const day = DAYS[date.getDay()]!;
  return `${day.charAt(0).toUpperCase()}${day.slice(1)}, ${date.getDate()} de ${MONTHS[date.getMonth()]}`;
}

/** Iniciales para el avatar: "Martín García" → "MG", "gonza" → "G". Vacío si no hay nombre. */
export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '';
  const first = Array.from(words[0]!)[0] ?? '';
  const last = words.length > 1 ? (Array.from(words[words.length - 1]!)[0] ?? '') : '';
  return (first + last).toUpperCase();
}
