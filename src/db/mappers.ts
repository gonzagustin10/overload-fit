import {
  MUSCLE_GROUPS,
  type Equipment,
  type Exercise,
  type MuscleGroup,
  type RoutineExercise,
  type SplitConfig,
  type SplitDay,
  type SplitTemplateKey,
  type SyncMeta,
  type SyncStatus,
} from '../types/types';

/** Filas tal como las devuelve SQLite: snake_case, booleanos 0/1, arrays en JSON. */

interface SyncMetaRow {
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  sync_status: SyncStatus;
}

export interface ExerciseRow extends SyncMetaRow {
  id: string;
  user_id: string | null;
  name: string;
  muscle_group: MuscleGroup;
  secondary_muscle_groups: string;
  equipment: Equipment;
  is_custom: 0 | 1;
}

export interface SplitConfigRow extends SyncMetaRow {
  id: string;
  user_id: string;
  name: string;
  template: SplitTemplateKey;
  days_per_week: number;
  is_active: 0 | 1;
}

export interface SplitDayRow extends SyncMetaRow {
  id: string;
  split_id: string;
  name: string;
  day_order: number;
}

export interface RoutineExerciseRow extends SyncMetaRow {
  id: string;
  split_day_id: string;
  exercise_id: string;
  position: number;
  target_sets: number;
  rep_range_min: number;
  rep_range_max: number;
  rest_seconds: number;
  weight_increment_kg: number | null;
  notes: string | null;
}

/** Columnas de exercises con prefijo `ex_`, para JOINs sin colisión de nombres. */
export type PrefixedExerciseRow = { [K in keyof ExerciseRow as `ex_${K}`]: ExerciseRow[K] };

export const toBit = (value: boolean): 0 | 1 => (value ? 1 : 0);

const MUSCLE_GROUP_SET: ReadonlySet<string> = new Set(MUSCLE_GROUPS);

const isMuscleGroup = (value: unknown): value is MuscleGroup =>
  typeof value === 'string' && MUSCLE_GROUP_SET.has(value);

/** Tolera JSON corrupto o valores desconocidos en vez de romper toda la consulta. */
function parseMuscleGroups(json: string): MuscleGroup[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter(isMuscleGroup) : [];
  } catch {
    return [];
  }
}

const mapSyncMeta = (row: SyncMetaRow): SyncMeta => ({
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  deletedAt: row.deleted_at,
});

export const mapExercise = (row: ExerciseRow): Exercise => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  muscleGroup: row.muscle_group,
  secondaryMuscleGroups: parseMuscleGroups(row.secondary_muscle_groups),
  equipment: row.equipment,
  isCustom: row.is_custom === 1,
  ...mapSyncMeta(row),
});

export const mapPrefixedExercise = (row: PrefixedExerciseRow): Exercise =>
  mapExercise({
    id: row.ex_id,
    user_id: row.ex_user_id,
    name: row.ex_name,
    muscle_group: row.ex_muscle_group,
    secondary_muscle_groups: row.ex_secondary_muscle_groups,
    equipment: row.ex_equipment,
    is_custom: row.ex_is_custom,
    created_at: row.ex_created_at,
    updated_at: row.ex_updated_at,
    deleted_at: row.ex_deleted_at,
    sync_status: row.ex_sync_status,
  });

export const mapSplitConfig = (row: SplitConfigRow): SplitConfig => ({
  id: row.id,
  userId: row.user_id,
  name: row.name,
  template: row.template,
  daysPerWeek: row.days_per_week,
  isActive: row.is_active === 1,
  ...mapSyncMeta(row),
});

export const mapSplitDay = (row: SplitDayRow): SplitDay => ({
  id: row.id,
  splitId: row.split_id,
  name: row.name,
  dayOrder: row.day_order,
  ...mapSyncMeta(row),
});

export const mapRoutineExercise = (row: RoutineExerciseRow): RoutineExercise => ({
  id: row.id,
  splitDayId: row.split_day_id,
  exerciseId: row.exercise_id,
  position: row.position,
  targetSets: row.target_sets,
  repRangeMin: row.rep_range_min,
  repRangeMax: row.rep_range_max,
  restSeconds: row.rest_seconds,
  weightIncrementKg: row.weight_increment_kg,
  notes: row.notes,
  ...mapSyncMeta(row),
});
