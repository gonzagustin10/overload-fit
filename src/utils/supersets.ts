/**
 * Superseries: ejercicios CONSECUTIVOS de un día que comparten `supersetGroup` se hacen
 * alternados, sin descanso entre ellos; el descanso va después del último del grupo.
 *
 * El grupo se guarda como número (1, 2…) por ejercicio. La UI solo maneja "unido con el
 * siguiente"; estas funciones traducen entre las dos formas y reparan grupos que quedaron
 * partidos al mover o quitar ejercicios.
 */

interface Groupable {
  supersetGroup?: number | null;
}

/** Si el ejercicio `index` está unido al siguiente en una superserie. */
export function isLinkedWithNext(exercises: readonly Groupable[], index: number): boolean {
  const group = exercises[index]?.supersetGroup ?? null;
  return group !== null && group === (exercises[index + 1]?.supersetGroup ?? null);
}

/** Grupos a partir de los enlaces "unido con el siguiente": 1, 2… y null para los sueltos. */
function groupsFromLinks(links: readonly boolean[], count: number): (number | null)[] {
  const groups: (number | null)[] = [];
  let next = 1;
  for (let i = 0; i < count; i++) {
    const linkedBefore = i > 0 && (links[i - 1] ?? false);
    const linkedAfter = links[i] ?? false;
    if (linkedBefore) groups.push(groups[i - 1] ?? null);
    else if (linkedAfter) groups.push(next++);
    else groups.push(null);
  }
  return groups;
}

const currentLinks = (exercises: readonly Groupable[]): boolean[] =>
  exercises.map((_, i) => isLinkedWithNext(exercises, i));

const withGroups = <T extends Groupable>(exercises: readonly T[], groups: readonly (number | null)[]): T[] =>
  exercises.map((e, i) => ((e.supersetGroup ?? null) === groups[i] ? e : { ...e, supersetGroup: groups[i] ?? null }));

/** Une o separa el ejercicio `index` del siguiente. */
export function toggleLinkWithNext<T extends Groupable>(exercises: readonly T[], index: number): T[] {
  if (index < 0 || index >= exercises.length - 1) return [...exercises];
  const links = currentLinks(exercises);
  links[index] = !links[index];
  return withGroups(exercises, groupsFromLinks(links, exercises.length));
}

/**
 * Renumera los grupos (1, 2…) respetando solo las corridas consecutivas: un grupo que quedó
 * partido al mover un ejercicio se separa, y un ejercicio solo deja de estar en superserie.
 */
export function normalizeSupersetGroups<T extends Groupable>(exercises: readonly T[]): T[] {
  return withGroups(exercises, groupsFromLinks(currentLinks(exercises), exercises.length));
}

/** Letra para mostrar el grupo: 1 → "A", 2 → "B"… */
export const supersetLabel = (group: number): string => String.fromCharCode(64 + Math.min(Math.max(group, 1), 26));

interface SessionExercise extends Groupable {
  sets: readonly { isCompleted: boolean }[];
}

/**
 * Tras completar una serie del ejercicio `index` (en el orden de la sesión): no se descansa si
 * algún ejercicio POSTERIOR de la misma superserie todavía tiene series sin hacer.
 */
export function shouldRestAfterSet(exercises: readonly SessionExercise[], index: number): boolean {
  const group = exercises[index]?.supersetGroup ?? null;
  if (group === null) return true;
  return !exercises
    .slice(index + 1)
    .some((e) => (e.supersetGroup ?? null) === group && e.sets.some((s) => !s.isCompleted));
}
