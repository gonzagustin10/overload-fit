import type { Repositories } from '../db/repositories/createRepositories';
import type { Equipment, Exercise, MuscleGroup, UUID } from '../types/types';
import { normalizeExerciseName } from '../utils/import/exerciseMatcher';
import type { ImportAnalysis } from '../utils/import/analyzeImport';
import { buildWorkoutDrafts } from '../utils/import/workoutDrafts';
import { createLogger } from '../utils/logger';

const log = createLogger('db');

/** Qué hacer con un ejercicio del archivo que no se emparejó solo. Sin elección = omitirlo. */
export type ImportChoice =
  | { kind: 'catalog'; exerciseId: UUID }
  | { kind: 'create'; muscleGroup: MuscleGroup; equipment: Equipment }
  | { kind: 'skip' };

export interface ImportProgress {
  workoutsDone: number;
  workoutsTotal: number;
}

export interface ImportSummary {
  importedWorkouts: number;
  importedSets: number;
  createdExercises: number;
  /** Sesiones que no tenían ninguna serie con ejercicio elegido. */
  emptyWorkouts: number;
  skippedSets: number;
  skippedExercises: string[];
  /** Sesiones que no se pudieron guardar. */
  failedWorkouts: number;
  firstError: string | null;
  cancelled: boolean;
}

export interface RunImportOptions {
  repos: Repositories;
  userId: UUID;
  analysis: ImportAnalysis;
  choices: Readonly<Record<string, ImportChoice>>;
  onProgress?: (progress: ImportProgress) => void;
  /** Se consulta entre sesión y sesión: lo ya guardado queda, y se puede reintentar sin duplicar. */
  isCancelled?: () => boolean;
}

const MAX_NAME_LENGTH = 120;
/** Cada tanto se cede el hilo para que la pantalla de progreso se siga dibujando. */
const YIELD_EVERY = 5;
const yieldToUi = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/** Crea (o reutiliza, si ya existe con ese nombre) un ejercicio propio por cada elección "crear". */
async function createExercises(
  repos: Repositories,
  userId: UUID,
  choices: ReadonlyMap<string, Extract<ImportChoice, { kind: 'create' }>>,
): Promise<{ ids: Map<string, UUID>; created: number }> {
  const ids = new Map<string, UUID>();
  const byNormalizedName = new Map<string, UUID>();
  let created = 0;

  for (const [importedName, choice] of choices) {
    const name = importedName.trim().slice(0, MAX_NAME_LENGTH);
    const key = normalizeExerciseName(name);
    const reused = byNormalizedName.get(key);
    if (reused) {
      ids.set(importedName, reused);
      continue;
    }
    let exercise: Exercise;
    try {
      exercise = await repos.exercises.createCustom(
        { name, muscleGroup: choice.muscleGroup, equipment: choice.equipment },
        userId,
      );
      created += 1;
    } catch (error) {
      // "Ya existe un ejercicio llamado…": se usa ese en vez de fallar.
      const existing = (await repos.exercises.getAll(userId)).find((e) => normalizeExerciseName(e.name) === key);
      if (!existing) throw error;
      exercise = existing;
    }
    byNormalizedName.set(key, exercise.id);
    ids.set(importedName, exercise.id);
  }
  return { ids, created };
}

/**
 * Guarda en el historial las sesiones del análisis, de a una (cada una en su transacción). Todo
 * queda pendiente de sincronizar. Como las sesiones ya guardadas se detectan como duplicadas,
 * repetir una importación interrumpida no duplica nada.
 */
export async function runImport({
  repos,
  userId,
  analysis,
  choices,
  onProgress,
  isCancelled,
}: RunImportOptions): Promise<ImportSummary> {
  const toCreate = new Map(
    Object.entries(choices).flatMap(([name, choice]) => (choice.kind === 'create' ? [[name, choice] as const] : [])),
  );
  const { ids: createdIds, created } = await createExercises(repos, userId, toCreate);

  const resolve = (name: string): UUID | null => {
    const auto = analysis.matched.get(name);
    if (auto) return auto;
    const choice = choices[name];
    if (choice?.kind === 'catalog') return choice.exerciseId;
    if (choice?.kind === 'create') return createdIds.get(name) ?? null;
    return null;
  };

  const summary: ImportSummary = {
    importedWorkouts: 0,
    importedSets: 0,
    createdExercises: created,
    emptyWorkouts: 0,
    skippedSets: 0,
    skippedExercises: analysis.unmatched.filter((u) => resolve(u.name) === null).map((u) => u.name),
    failedWorkouts: 0,
    firstError: null,
    cancelled: false,
  };

  const total = analysis.workouts.length;
  for (const [index, workout] of analysis.workouts.entries()) {
    if (isCancelled?.()) {
      summary.cancelled = true;
      break;
    }
    const drafts = buildWorkoutDrafts(workout, resolve);
    if (!drafts) {
      summary.emptyWorkouts += 1;
    } else {
      summary.skippedSets += drafts.skippedSets;
      try {
        await repos.workouts.saveWorkout(drafts.workout, drafts.sets, userId);
        summary.importedWorkouts += 1;
        summary.importedSets += drafts.sets.length;
      } catch (error) {
        summary.failedWorkouts += 1;
        summary.firstError ??= error instanceof Error ? error.message : String(error);
        log.warn(`No se pudo importar la sesión del ${workout.startedAt}:`, error);
      }
    }
    onProgress?.({ workoutsDone: index + 1, workoutsTotal: total });
    if ((index + 1) % YIELD_EVERY === 0) await yieldToUi();
  }

  log.info(`Importación: ${summary.importedWorkouts}/${total} sesiones, ${summary.importedSets} series`);
  return summary;
}
