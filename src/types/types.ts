/**
 * Modelos de dominio de Overload Fit.
 *
 * Convenciones:
 * - IDs son UUID v4 (string) generados en el cliente → permiten crear registros offline
 *   sin colisiones al sincronizar con Supabase.
 * - Fechas en ISO-8601 UTC (string). SQLite no tiene tipo fecha nativo.
 * - Los modelos usan camelCase; los repositorios mapean desde/hacia snake_case de la DB.
 */

export type UUID = string;
export type ISODateString = string;

// ---------------------------------------------------------------------------
// Sincronización
// ---------------------------------------------------------------------------

/** Estado local de sincronización de una fila (solo existe en SQLite). */
export type SyncStatus = 'synced' | 'pending' | 'conflict';

/** Metadatos compartidos por todas las entidades sincronizables. */
export interface SyncMeta {
  createdAt: ISODateString;
  updatedAt: ISODateString;
  /** Soft delete: necesario para propagar borrados entre dispositivos. */
  deletedAt: ISODateString | null;
}

/** Metadatos que solo viven en el dispositivo. */
export interface LocalSyncMeta extends SyncMeta {
  syncStatus: SyncStatus;
}

// ---------------------------------------------------------------------------
// Catálogo de ejercicios
// ---------------------------------------------------------------------------

export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
  'core',
  'full_body',
] as const;

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EQUIPMENT_TYPES = [
  'barbell',
  'dumbbell',
  'machine',
  'cable',
  'bodyweight',
  'kettlebell',
  'band',
  'other',
] as const;

export type Equipment = (typeof EQUIPMENT_TYPES)[number];

export interface Exercise extends SyncMeta {
  id: UUID;
  /** null → ejercicio del catálogo base (global). Con valor → ejercicio custom del usuario. */
  userId: UUID | null;
  name: string;
  muscleGroup: MuscleGroup;
  /** Grupos secundarios, útiles para filtros y volumen semanal. */
  secondaryMuscleGroups: MuscleGroup[];
  equipment: Equipment;
  isCustom: boolean;
}

// ---------------------------------------------------------------------------
// Perfil y peso corporal
// ---------------------------------------------------------------------------

export const WEIGHT_UNITS = ['kg', 'lb'] as const;
/** Unidad en la que se muestran y cargan los pesos. En la DB todo se guarda en kg. */
export type WeightUnit = (typeof WEIGHT_UNITS)[number];

export const SEXES = ['male', 'female'] as const;
/** Se usa solo para estimar cargas iniciales y rangos de fuerza. */
export type Sex = (typeof SEXES)[number];

export const EXPERIENCE_LEVELS = ['never', 'beginner', 'intermediate', 'advanced'] as const;
export type ExperienceLevel = (typeof EXPERIENCE_LEVELS)[number];

export const TRAINING_LOCATIONS = ['commercial_gym', 'small_gym', 'home_dumbbells', 'bodyweight'] as const;
/** Dónde entrena: define el equipamiento disponible para sustituciones y planes. */
export type TrainingLocation = (typeof TRAINING_LOCATIONS)[number];

export const INJURIES = ['back', 'knee', 'hip', 'shoulder', 'elbow', 'wrist'] as const;
export type Injury = (typeof INJURIES)[number];

/** Una fila por usuario (`id` = id del usuario). null en un campo = el usuario no lo indicó. */
export interface UserProfile extends SyncMeta {
  id: UUID;
  userId: UUID;
  sex: Sex | null;
  experience: ExperienceLevel | null;
  weightUnit: WeightUnit;
  /** Descanso con el que se crean los ejercicios nuevos de una rutina. */
  defaultRestSeconds: number;
  /** Muestra el campo RPE en cada serie. */
  rpeEnabled: boolean;
  trainingLocation: TrainingLocation | null;
  injuries: Injury[];
  /** null → todavía no pasó por el onboarding (ni lo salteó). */
  onboardingCompletedAt: ISODateString | null;
}

/** Campos editables del perfil. */
export type UserProfileInput = Partial<
  Pick<
    UserProfile,
    | 'sex'
    | 'experience'
    | 'weightUnit'
    | 'defaultRestSeconds'
    | 'rpeEnabled'
    | 'trainingLocation'
    | 'injuries'
    | 'onboardingCompletedAt'
  >
>;

/** Fecha local del dispositivo, sin hora: "2026-10-23". */
export type LocalDateString = string;

/** Nota libre del usuario sobre un ejercicio (técnica, ajuste de la máquina…). */
export interface ExerciseNote extends SyncMeta {
  id: UUID;
  userId: UUID;
  exerciseId: UUID;
  note: string;
}

export interface BodyWeightLog extends SyncMeta {
  id: UUID;
  userId: UUID;
  loggedOn: LocalDateString;
  weightKg: number;
}

// ---------------------------------------------------------------------------
// Constructor de rutinas por Splits
// ---------------------------------------------------------------------------

export type SplitTemplateKey =
  | 'upper_lower_4'
  | 'push_pull_legs_3'
  | 'push_pull_legs_6'
  | 'full_body_3'
  | 'custom';

/** Plantilla estática (no persistida) usada en el Paso 1 del asistente. */
export interface SplitTemplate {
  key: SplitTemplateKey;
  name: string;
  description: string;
  daysPerWeek: number;
  /** Nombres de los días que se generan automáticamente, en orden. */
  dayNames: readonly string[];
}

/** Una rutina completa del usuario (instancia de una plantilla). */
export interface SplitConfig extends SyncMeta {
  id: UUID;
  userId: UUID;
  name: string;
  template: SplitTemplateKey;
  daysPerWeek: number;
  /** Solo un split activo por usuario: es el que se ofrece al iniciar entrenamiento. */
  isActive: boolean;
}

export interface SplitDay extends SyncMeta {
  id: UUID;
  splitId: UUID;
  /** Ej: "Torso A", "Pierna B". */
  name: string;
  /** Orden dentro del split, base 0. */
  dayOrder: number;
}

/**
 * Tabla intermedia SplitDay ↔ Exercise con la prescripción del ejercicio en ese día.
 */
export interface RoutineExercise extends SyncMeta {
  id: UUID;
  splitDayId: UUID;
  exerciseId: UUID;
  /** Orden del ejercicio dentro del día, base 0. */
  position: number;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number;
  /** Incremento de carga al progresar. null → usa el default global (2.5 kg). */
  weightIncrementKg: number | null;
  notes: string | null;
  /** Ejercicios consecutivos con el mismo número forman una superserie. null → suelto. */
  supersetGroup: number | null;
  /** Agarre planificado (ver GripSelection). null → sin especificar. */
  grip: GripType | null;
  gripWidth: GripWidth | null;
}

/** RoutineExercise con su Exercise resuelto, para la UI. */
export interface RoutineExerciseWithExercise extends RoutineExercise {
  exercise: Exercise;
}

export interface SplitDayWithExercises extends SplitDay {
  exercises: RoutineExerciseWithExercise[];
}

/** Rutina completa: split + días + ejercicios asignados. */
export interface SplitWithDays extends SplitConfig {
  days: SplitDayWithExercises[];
}

// ---------------------------------------------------------------------------
// Inputs de escritura (lo que produce la UI; IDs y metadatos los pone el repositorio)
// ---------------------------------------------------------------------------

export interface NewCustomExercise {
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscleGroups?: MuscleGroup[];
  equipment: Equipment;
}

/** `id` presente → actualiza esa fila; ausente → crea una nueva. */
export interface RoutineExerciseDraft {
  id?: UUID;
  exerciseId: UUID;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number;
  weightIncrementKg?: number | null;
  notes?: string | null;
  supersetGroup?: number | null;
  grip?: GripType | null;
  gripWidth?: GripWidth | null;
}

/** El orden de los días y de los ejercicios lo define la posición en el array. */
export interface SplitDayDraft {
  id?: UUID;
  name: string;
  exercises: RoutineExerciseDraft[];
}

export interface SplitDraft {
  id?: UUID;
  name: string;
  template: SplitTemplateKey;
  isActive: boolean;
  days: SplitDayDraft[];
}

// ---------------------------------------------------------------------------
// Registro de entrenamientos
// ---------------------------------------------------------------------------

export interface WorkoutLog extends SyncMeta {
  id: UUID;
  userId: UUID;
  /** Nullable: el día puede borrarse después sin perder el historial. */
  splitDayId: UUID | null;
  /** Snapshot del nombre del día al momento de entrenar ("Torso A"). */
  splitDayName: string;
  startedAt: ISODateString;
  /** null mientras la sesión está activa. */
  finishedAt: ISODateString | null;
  notes: string | null;
}

export const GRIP_TYPES = ['pronated', 'supinated', 'neutral', 'mixed'] as const;
/** Orientación de las manos: prono (palmas hacia adelante/abajo), supino (hacia vos), neutro o mixto. */
export type GripType = (typeof GRIP_TYPES)[number];

export const GRIP_WIDTHS = ['narrow', 'medium', 'wide'] as const;
/** Separación de las manos respecto del ancho de hombros: cerrado, medio (≈ hombros) o ancho. */
export type GripWidth = (typeof GRIP_WIDTHS)[number];

/** Agarre elegido. null en un campo = sin especificar (es lo que tienen los datos anteriores). */
export interface GripSelection {
  grip: GripType | null;
  gripWidth: GripWidth | null;
}

export const SET_TYPES = ['normal', 'warmup', 'drop', 'failure'] as const;
/**
 * normal: serie de trabajo · warmup: calentamiento (no cuenta para nada) · drop: descendente
 * (cuenta para volumen y récords, no para la progresión) · failure: al fallo (cuenta como normal).
 */
export type SetType = (typeof SET_TYPES)[number];

export interface SetLog extends SyncMeta {
  id: UUID;
  workoutLogId: UUID;
  exerciseId: UUID;
  /** Nullable: permite ejercicios agregados "al vuelo" que no están en la rutina. */
  routineExerciseId: UUID | null;
  /** Número de serie dentro del ejercicio, base 1. */
  setNumber: number;
  weightKg: number;
  reps: number;
  isCompleted: boolean;
  /** Las series de calentamiento no cuentan para la sobrecarga progresiva. Igual a setType === 'warmup'. */
  isWarmup: boolean;
  setType: SetType;
  /** Esfuerzo percibido opcional (1-10). */
  rpe: number | null;
  completedAt: ISODateString | null;
  /** Agarre con el que se hizo la serie. Los récords y el "último peso" se separan por agarre. */
  grip: GripType | null;
  gripWidth: GripWidth | null;
}

export interface WorkoutWithSets extends WorkoutLog {
  /** Ordenadas por ejercicio (orden de la rutina) y número de serie. */
  sets: SetLog[];
}

/** Series de un ejercicio dentro de una sesión. */
export interface WorkoutExerciseGroup {
  exercise: Exercise;
  sets: SetLog[];
}

/** Sesión con sus series agrupadas por ejercicio, para Historial / Calendario. */
export interface WorkoutDetail extends WorkoutLog {
  exercises: WorkoutExerciseGroup[];
}

/** Última sesión finalizada donde se hizo un ejercicio: insumo de la sobrecarga progresiva. */
export interface LastExerciseSession {
  workoutLog: WorkoutLog;
  /** Solo las series de ese ejercicio, ordenadas por set_number. */
  sets: SetLog[];
  /**
   * Si en esa sesión el ejercicio se hizo antes ('earlier') o después ('later') de su lugar en la
   * rutina, respecto de los demás ejercicios del día. null: en su lugar (o no se puede saber).
   */
  positionShift: PositionShift;
}

export type PositionShift = 'earlier' | 'later' | null;

/** Métricas calculadas sobre las series efectivas (completadas y sin calentamiento). */
export interface ExerciseSessionMetrics {
  workingSets: number;
  totalReps: number;
  /** Σ peso × reps. */
  totalVolumeKg: number;
  topWeightKg: number | null;
  /** Mejor 1RM estimado de la sesión (fórmula de Epley). */
  estimatedOneRepMaxKg: number | null;
}

export interface ExerciseHistoryEntry extends ExerciseSessionMetrics {
  workoutLogId: UUID;
  splitDayName: string;
  startedAt: ISODateString;
  finishedAt: ISODateString;
  sets: SetLog[];
}

/** `id` presente → actualiza esa sesión; ausente → crea una nueva. */
export interface NewWorkoutDraft {
  id?: UUID;
  splitDayId: UUID | null;
  splitDayName: string;
  startedAt: ISODateString;
  /** null → sesión activa; con valor → finalizada. */
  finishedAt: ISODateString | null;
  notes?: string | null;
}

/** `id` presente → actualiza esa serie; ausente → crea una nueva. */
export interface NewSetLogDraft {
  id?: UUID;
  exerciseId: UUID;
  routineExerciseId?: UUID | null;
  setNumber: number;
  weightKg: number;
  reps: number;
  isCompleted: boolean;
  isWarmup?: boolean;
  /** Si se pasa, manda sobre `isWarmup`. */
  setType?: SetType;
  rpe?: number | null;
  /** Si se omite y la serie está completada, se usa el momento del guardado. */
  completedAt?: ISODateString | null;
  grip?: GripType | null;
  gripWidth?: GripWidth | null;
}

// ---------------------------------------------------------------------------
// Sobrecarga progresiva
// ---------------------------------------------------------------------------

export type ProgressionAction =
  /** Sin historial: el usuario elige el peso inicial. */
  | 'start'
  /** Tope del rango alcanzado en todas las series: subir peso y volver al piso. */
  | 'increase_weight'
  /** Mantener peso e intentar sumar repeticiones. */
  | 'increase_reps';

export interface SetSuggestion {
  setNumber: number;
  /** null cuando no hay historial y no se puede sugerir un peso. */
  weightKg: number | null;
  targetReps: number;
}

export interface ProgressionSuggestion {
  exerciseId: UUID;
  action: ProgressionAction;
  /** Peso de trabajo de la sesión anterior (null si no hay historial). */
  previousWeightKg: number | null;
  suggestedWeightKg: number | null;
  sets: SetSuggestion[];
  /** Mensaje listo para mostrar en la UI. */
  message: string;
  /** Aclaración opcional (p. ej. la última vez se hizo en otro orden). */
  note?: string;
  /** Solo en la primera vez: el peso es una estimación según el perfil (ver utils/startingLoad). */
  startingLoad?: {
    /** No había peso corporal registrado y se usó uno típico. */
    assumedBodyWeight: boolean;
    /** Se sugiere el mínimo cargable (p. ej. la barra vacía). */
    atMinimum: boolean;
  };
}
