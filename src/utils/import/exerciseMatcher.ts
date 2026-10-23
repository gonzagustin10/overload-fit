import { IMPORT_ALIASES } from '../../data/importAliases';
import type { Equipment, Exercise, UUID } from '../../types/types';

/** Mismo formato de ID que el catálogo base (`src/db/seedExercises.ts`). */
const catalogId = (n: number): UUID => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

/** Minúsculas, sin tildes ni signos: "Bench Press (Barbell)" → "bench press barbell". */
export function normalizeExerciseName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** nombre normalizado → ID del catálogo, a partir de la tabla de alias. */
const ALIAS_INDEX: ReadonlyMap<string, UUID> = new Map(
  Object.entries(IMPORT_ALIASES).flatMap(([n, names]) => names.map((name) => [normalizeExerciseName(name), catalogId(Number(n))] as const)),
);

/** Los alias de cada ejercicio del catálogo, por su ID. */
const ALIASES_BY_ID: ReadonlyMap<UUID, readonly string[]> = new Map(
  Object.entries(IMPORT_ALIASES).map(([n, names]) => [catalogId(Number(n)), names]),
);
export const aliasesByCatalogId = (): ReadonlyMap<UUID, readonly string[]> => ALIASES_BY_ID;
export { ALIAS_INDEX };

const STOP_WORDS = new Set(['de', 'con', 'en', 'la', 'el', 'a', 'una', 'and', 'the', 'with']);

const tokens = (normalized: string): Set<string> => new Set(normalized.split(' ').filter((t) => t.length > 1 && !STOP_WORDS.has(t)));

/**
 * Qué tan parecidos son dos nombres (0 a 1): promedio entre Jaccard (palabras compartidas sobre el
 * total) y solapamiento (compartidas sobre el nombre más corto). Con solo Jaccard, "Zottman Curl"
 * no se parecería a ningún curl; con solo solapamiento, cualquier palabra suelta empataría todo.
 */
function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared += 1;
  const jaccard = shared / (a.size + b.size - shared);
  const overlap = shared / Math.min(a.size, b.size);
  return (jaccard + overlap) / 2;
}

export interface ExerciseMatcher {
  /** El ejercicio equivalente (por alias o por nombre exacto), o null si hay que resolverlo a mano. */
  match: (importedName: string) => UUID | null;
  /** Los ejercicios más parecidos para sugerir, del más al menos parecido. */
  suggest: (importedName: string, limit?: number) => Exercise[];
}

/**
 * Empareja los nombres de un archivo con los ejercicios de la app. Prioridad: un ejercicio propio
 * con el mismo nombre, el nombre del catálogo y, por último, la tabla de alias en inglés.
 */
export function createExerciseMatcher(catalog: readonly Exercise[]): ExerciseMatcher {
  const active = catalog.filter((e) => !e.deletedAt);
  const byId = new Map(active.map((e) => [e.id, e]));
  const byName = new Map<string, UUID>();
  // Primero los del catálogo y después los propios, para que un ejercicio propio con el mismo nombre gane.
  for (const e of [...active].sort((a, b) => Number(a.isCustom) - Number(b.isCustom))) byName.set(normalizeExerciseName(e.name), e.id);

  // Para sugerir: cada ejercicio con su nombre y sus alias.
  const searchable = active.map((e) => {
    const aliasNames = [...(ALIASES_BY_ID.get(e.id) ?? [])];
    return { exercise: e, tokenSets: [e.name, ...aliasNames].map((name) => tokens(normalizeExerciseName(name))) };
  });

  const match = (importedName: string): UUID | null => {
    const normalized = normalizeExerciseName(importedName);
    if (normalized === '') return null;
    const direct = byName.get(normalized);
    if (direct) return direct;
    const alias = ALIAS_INDEX.get(normalized);
    return alias && byId.has(alias) ? alias : null;
  };

  const suggest = (importedName: string, limit = 3): Exercise[] => {
    const wanted = tokens(normalizeExerciseName(importedName));
    return searchable
      .map(({ exercise, tokenSets }) => ({ exercise, score: Math.max(0, ...tokenSets.map((t) => similarity(wanted, t))) }))
      .filter((s) => s.score >= 0.34)
      .sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name, 'es'))
      .slice(0, limit)
      .map((s) => s.exercise);
  };

  return { match, suggest };
}

/** El equipamiento que indica el nombre: "Curl (Dumbbell)" → 'dumbbell'. 'other' si no dice. */
export function inferEquipment(importedName: string): Equipment {
  const text = normalizeExerciseName(importedName);
  const rules: readonly [RegExp, Equipment][] = [
    [/\bbarbell\b|\bez bar\b|\bsmith\b|\bt bar\b/, 'barbell'],
    [/\bdumbbells?\b/, 'dumbbell'],
    [/\bkettlebell\b/, 'kettlebell'],
    [/\bcable\b|\bpulldown\b|\bpushdown\b|\bpulley\b/, 'cable'],
    [/\bmachine\b|\bplate loaded\b|\bpec deck\b|\bleg press\b/, 'machine'],
    [/\bband\b|\bresistance\b/, 'band'],
    [/\bbodyweight\b|\bbody weight\b|\bassisted\b/, 'bodyweight'],
  ];
  return rules.find(([pattern]) => pattern.test(text))?.[1] ?? 'other';
}
