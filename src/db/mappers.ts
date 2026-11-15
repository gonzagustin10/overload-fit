import {
  INJURIES,
  MUSCLE_GROUPS,
  type BodyWeightLog,
  type ExperienceLevel,
  type Injury,
  type SetType,
  type Sex,
  type TrainingLocation,
  type UserProfile,
  type WeightUnit,
  type Equipment,
  type Exercise,
  type MuscleGroup,
  type RoutineExercise,
  type SetLog,
  type SplitConfig,
  type SplitDay,
  type SplitTemplateKey,
  type SyncMeta,
  type SyncStatus,
  type WorkoutLog,
} from '../types/types';
import { toGripType, toGripWidth } from '../utils/grip';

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
  superset_group: number | null;
  grip: string | null;
  grip_width: string | null;
}

export interface WorkoutLogRow extends SyncMetaRow {
  id: string;
  user_id: string;
  split_day_id: string | null;
  split_day_name: string;
  started_at: string;
  finished_at: string | null;
  notes: string | null;
}

export interface SetLogRow extends SyncMetaRow {
  id: string;
  workout_log_id: string;
  exercise_id: string;
  routine_exercise_id: string | null;
  set_number: number;
  weight_kg: number;
  reps: number;
  is_completed: 0 | 1;
  is_warmup: 0 | 1;
  set_type: SetType;
  rpe: number | null;
  completed_at: string | null;
  grip: string | null;
  grip_width: string | null;
}

export interface UserProfileRow extends SyncMetaRow {
  id: string;
  user_id: string;
  sex: Sex | null;
  experience: ExperienceLevel | null;
  weight_unit: WeightUnit;
  default_rest_seconds: number;
  rpe_enabled: 0 | 1;
  training_location: TrainingLocation | null;
  injuries: string;
  onboarding_completed_at: string | null;
}

export interface BodyWeightLogRow extends SyncMetaRow {
  id: string;
  user_id: string;
  logged_on: string;
  weight_kg: number;
}

/** Columnas de exercises con prefijo `ex_`, para JOINs sin colisión de nombres. */
export type PrefixedExerciseRow = { [K in keyof ExerciseRow as `ex_${K}`]: ExerciseRow[K] };

const EXERCISE_COLUMNS = [
  'id',
  'user_id',
  'name',
  'muscle_group',
  'secondary_muscle_groups',
  'equipment',
  'is_custom',
  'created_at',
  'updated_at',
  'deleted_at',
  'sync_status',
] as const satisfies readonly (keyof ExerciseRow)[];

/** Fragmento SELECT para un JOIN con `exercises e` que produce un PrefixedExerciseRow. */
export const PREFIXED_EXERCISE_SELECT = EXERCISE_COLUMNS.map((c) => `e.${c} AS ex_${c}`).join(', ');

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

const INJURY_SET: ReadonlySet<string> = new Set(INJURIES);

function parseInjuries(json: string): Injury[] {
  try {
    const parsed: unknown = JSON.parse(json);
    return Array.isArray(parsed)
      ? parsed.filter((value): value is Injury => typeof value === 'string' && INJURY_SET.has(value))
      : [];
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
  supersetGroup: row.superset_group,
  grip: toGripType(row.grip),
  gripWidth: toGripWidth(row.grip_width),
  ...mapSyncMeta(row),
});

export const mapWorkoutLog = (row: WorkoutLogRow): WorkoutLog => ({
  id: row.id,
  userId: row.user_id,
  splitDayId: row.split_day_id,
  splitDayName: row.split_day_name,
  startedAt: row.started_at,
  finishedAt: row.finished_at,
  notes: row.notes,
  ...mapSyncMeta(row),
});

export const mapUserProfile = (row: UserProfileRow): UserProfile => ({
  id: row.id,
  userId: row.user_id,
  sex: row.sex,
  experience: row.experience,
  weightUnit: row.weight_unit,
  defaultRestSeconds: row.default_rest_seconds,
  rpeEnabled: row.rpe_enabled === 1,
  trainingLocation: row.training_location,
  injuries: parseInjuries(row.injuries),
  onboardingCompletedAt: row.onboarding_completed_at,
  ...mapSyncMeta(row),
});

export const mapBodyWeightLog = (row: BodyWeightLogRow): BodyWeightLog => ({
  id: row.id,
  userId: row.user_id,
  loggedOn: row.logged_on,
  weightKg: row.weight_kg,
  ...mapSyncMeta(row),
});

export const mapSetLog = (row: SetLogRow): SetLog => ({
  id: row.id,
  workoutLogId: row.workout_log_id,
  exerciseId: row.exercise_id,
  routineExerciseId: row.routine_exercise_id,
  setNumber: row.set_number,
  weightKg: row.weight_kg,
  reps: row.reps,
  isCompleted: row.is_completed === 1,
  isWarmup: row.is_warmup === 1,
  // Una versión anterior de la app pudo subir is_warmup sin set_type: manda is_warmup.
  setType: row.is_warmup === 1 ? 'warmup' : row.set_type === 'warmup' ? 'normal' : row.set_type,
  rpe: row.rpe,
  completedAt: row.completed_at,
  grip: toGripType(row.grip),
  gripWidth: toGripWidth(row.grip_width),
  ...mapSyncMeta(row),
});
