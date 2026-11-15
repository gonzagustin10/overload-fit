import { normalizeTimestamp } from '../../utils/dates';
import type { SyncedTable } from '../schema';

/** Fila tal como la devuelve / recibe Supabase (JSON de PostgREST). */
export type RemoteRow = Record<string, unknown>;
/** Fila tal como se guarda en SQLite. */
export type LocalRow = Record<string, string | number | null>;

export interface TableSpec {
  table: SyncedTable;
  /** Columnas sincronizadas (todas menos sync_status). Constantes: nunca vienen del usuario. */
  columns: readonly string[];
  booleanColumns: readonly string[];
  /** Arrays guardados como JSON en SQLite y como array nativo en Postgres. */
  jsonArrayColumns: readonly string[];
  timestampColumns: readonly string[];
  /**
   * Condición (alias `t`) para subir solo filas del usuario actual. Evita intentar subir
   * datos de otra cuenta que haya usado el mismo dispositivo (RLS los rechazaría).
   */
  ownedBy: string;
  /**
   * Para tablas hijas: condición (alias `t`) de que el padre ya está subido (no 'pending').
   * Si el padre se creó o cambió después de subir su tabla en esta misma corrida (p. ej. se
   * inicia un entrenamiento mientras sincroniza), el hijo espera a la próxima: subirlo antes
   * que el padre lo rechaza RLS, que valida la propiedad a través del padre en el servidor.
   */
  parentPushed?: string;
}

const META = ['created_at', 'updated_at', 'deleted_at'] as const;

/** En orden de dependencia: padres antes que hijos (push y pull respetan las FK). */
export const TABLE_SPECS: readonly TableSpec[] = [
  {
    table: 'exercises',
    columns: ['id', 'user_id', 'name', 'muscle_group', 'secondary_muscle_groups', 'equipment', 'is_custom', ...META],
    booleanColumns: ['is_custom'],
    jsonArrayColumns: ['secondary_muscle_groups'],
    timestampColumns: [...META],
    // El catálogo base (user_id NULL) nunca se sube.
    ownedBy: 't.user_id = $userId',
  },
  {
    table: 'split_configs',
    columns: ['id', 'user_id', 'name', 'template', 'days_per_week', 'is_active', ...META],
    booleanColumns: ['is_active'],
    jsonArrayColumns: [],
    timestampColumns: [...META],
    ownedBy: 't.user_id = $userId',
  },
  {
    table: 'split_days',
    columns: ['id', 'split_id', 'name', 'day_order', ...META],
    booleanColumns: [],
    jsonArrayColumns: [],
    timestampColumns: [...META],
    ownedBy: 'EXISTS (SELECT 1 FROM split_configs s WHERE s.id = t.split_id AND s.user_id = $userId)',
    parentPushed: `NOT EXISTS (SELECT 1 FROM split_configs p WHERE p.id = t.split_id AND p.sync_status = 'pending')`,
  },
  {
    table: 'routine_exercises',
    columns: [
      'id', 'split_day_id', 'exercise_id', 'position', 'target_sets', 'rep_range_min', 'rep_range_max',
      'rest_seconds', 'weight_increment_kg', 'notes', 'superset_group', 'grip', 'grip_width', ...META,
    ],
    booleanColumns: [],
    jsonArrayColumns: [],
    timestampColumns: [...META],
    ownedBy: `EXISTS (
      SELECT 1 FROM split_days d JOIN split_configs s ON s.id = d.split_id
      WHERE d.id = t.split_day_id AND s.user_id = $userId
    )`,
    parentPushed: `NOT EXISTS (SELECT 1 FROM split_days p WHERE p.id = t.split_day_id AND p.sync_status = 'pending')`,
  },
  {
    table: 'workout_logs',
    columns: ['id', 'user_id', 'split_day_id', 'split_day_name', 'started_at', 'finished_at', 'notes', ...META],
    booleanColumns: [],
    jsonArrayColumns: [],
    timestampColumns: ['started_at', 'finished_at', ...META],
    ownedBy: 't.user_id = $userId',
  },
  {
    table: 'set_logs',
    columns: [
      'id', 'workout_log_id', 'exercise_id', 'routine_exercise_id', 'set_number', 'weight_kg', 'reps',
      'is_completed', 'is_warmup', 'set_type', 'rpe', 'completed_at', 'grip', 'grip_width', ...META,
    ],
    booleanColumns: ['is_completed', 'is_warmup'],
    jsonArrayColumns: [],
    timestampColumns: ['completed_at', ...META],
    ownedBy: 'EXISTS (SELECT 1 FROM workout_logs w WHERE w.id = t.workout_log_id AND w.user_id = $userId)',
    parentPushed: `NOT EXISTS (SELECT 1 FROM workout_logs p WHERE p.id = t.workout_log_id AND p.sync_status = 'pending')`,
  },
  {
    table: 'user_profiles',
    columns: [
      'id', 'user_id', 'sex', 'experience', 'weight_unit', 'default_rest_seconds', 'rpe_enabled',
      'training_location', 'injuries', 'onboarding_completed_at', ...META,
    ],
    booleanColumns: ['rpe_enabled'],
    jsonArrayColumns: ['injuries'],
    timestampColumns: ['onboarding_completed_at', ...META],
    ownedBy: 't.user_id = $userId',
  },
  {
    table: 'body_weight_logs',
    columns: ['id', 'user_id', 'logged_on', 'weight_kg', ...META],
    booleanColumns: [],
    jsonArrayColumns: [],
    timestampColumns: [...META],
    ownedBy: 't.user_id = $userId',
  },
  {
    table: 'exercise_notes',
    columns: ['id', 'user_id', 'exercise_id', 'note', ...META],
    booleanColumns: [],
    jsonArrayColumns: [],
    timestampColumns: [...META],
    ownedBy: 't.user_id = $userId',
    // La nota de un ejercicio propio espera a que el ejercicio esté subido (FK en Supabase).
    parentPushed: `NOT EXISTS (SELECT 1 FROM exercises p WHERE p.id = t.exercise_id AND p.sync_status = 'pending')`,
  },
];

/** SQLite → Supabase: 0/1 → boolean, JSON → array. sync_status no viaja. */
export function toRemoteRow(spec: TableSpec, row: LocalRow): RemoteRow {
  const remote: RemoteRow = {};
  for (const column of spec.columns) {
    const value = row[column] ?? null;
    if (spec.booleanColumns.includes(column)) remote[column] = value === 1;
    else if (spec.jsonArrayColumns.includes(column)) remote[column] = typeof value === 'string' ? (JSON.parse(value) as unknown) : [];
    else remote[column] = value;
  }
  return remote;
}

/** Supabase → SQLite: boolean → 0/1, array → JSON, timestamps al formato canónico. */
export function toLocalRow(spec: TableSpec, row: RemoteRow): LocalRow {
  const local: LocalRow = {};
  for (const column of spec.columns) {
    const value = row[column];
    if (spec.booleanColumns.includes(column)) {
      local[column] = value === true ? 1 : 0;
    } else if (spec.jsonArrayColumns.includes(column)) {
      local[column] = JSON.stringify(Array.isArray(value) ? value : []);
    } else if (value === null || value === undefined) {
      local[column] = null;
    } else if (spec.timestampColumns.includes(column)) {
      local[column] = normalizeTimestamp(String(value));
    } else if (typeof value === 'number' || typeof value === 'string') {
      local[column] = value;
    } else {
      throw new Error(`Valor inesperado en ${spec.table}.${column}: ${JSON.stringify(value)}`);
    }
  }
  if (typeof local.id !== 'string') throw new Error(`Fila de ${spec.table} sin id.`);
  return local;
}
