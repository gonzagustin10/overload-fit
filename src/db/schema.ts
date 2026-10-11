/**
 * Esquema local (Expo SQLite).
 *
 * Espeja las tablas de Supabase (`supabase/migrations/0001_init.sql`) con estas diferencias:
 * - Booleanos como INTEGER (0/1), arrays como JSON en TEXT, fechas como TEXT ISO-8601.
 * - Columna `sync_status` ('synced' | 'pending' | 'conflict') que solo existe localmente.
 *   Toda escritura local marca la fila como 'pending'; el SyncService la sube y la pasa a 'synced'.
 * - Borrados siempre lógicos (`deleted_at`) para poder propagarlos a la nube.
 *
 * Cada migración se aplica una sola vez, controlada por `PRAGMA user_version`.
 */

const SYNC_COLUMNS = `
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at   TEXT,
  sync_status  TEXT NOT NULL DEFAULT 'pending'
               CHECK (sync_status IN ('synced', 'pending', 'conflict'))
`;

const MIGRATION_001 = `
CREATE TABLE IF NOT EXISTS exercises (
  id                       TEXT PRIMARY KEY NOT NULL,
  user_id                  TEXT,
  name                     TEXT NOT NULL,
  muscle_group             TEXT NOT NULL,
  secondary_muscle_groups  TEXT NOT NULL DEFAULT '[]',
  equipment                TEXT NOT NULL,
  is_custom                INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0, 1)),
  ${SYNC_COLUMNS}
);
CREATE INDEX IF NOT EXISTS idx_exercises_muscle_group ON exercises (muscle_group);

CREATE TABLE IF NOT EXISTS split_configs (
  id             TEXT PRIMARY KEY NOT NULL,
  user_id        TEXT NOT NULL,
  name           TEXT NOT NULL,
  template       TEXT NOT NULL,
  days_per_week  INTEGER NOT NULL CHECK (days_per_week BETWEEN 1 AND 7),
  is_active      INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
  ${SYNC_COLUMNS}
);

CREATE TABLE IF NOT EXISTS split_days (
  id         TEXT PRIMARY KEY NOT NULL,
  split_id   TEXT NOT NULL REFERENCES split_configs (id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  day_order  INTEGER NOT NULL,
  ${SYNC_COLUMNS}
);
CREATE INDEX IF NOT EXISTS idx_split_days_split ON split_days (split_id, day_order);

CREATE TABLE IF NOT EXISTS routine_exercises (
  id                   TEXT PRIMARY KEY NOT NULL,
  split_day_id         TEXT NOT NULL REFERENCES split_days (id) ON DELETE CASCADE,
  exercise_id          TEXT NOT NULL REFERENCES exercises (id),
  position             INTEGER NOT NULL,
  target_sets          INTEGER NOT NULL CHECK (target_sets BETWEEN 1 AND 20),
  rep_range_min        INTEGER NOT NULL CHECK (rep_range_min >= 1),
  rep_range_max        INTEGER NOT NULL,
  rest_seconds         INTEGER NOT NULL DEFAULT 90 CHECK (rest_seconds >= 0),
  weight_increment_kg  REAL CHECK (weight_increment_kg IS NULL OR weight_increment_kg > 0),
  notes                TEXT,
  ${SYNC_COLUMNS},
  CHECK (rep_range_max >= rep_range_min)
);
CREATE INDEX IF NOT EXISTS idx_routine_exercises_day ON routine_exercises (split_day_id, position);

CREATE TABLE IF NOT EXISTS workout_logs (
  id              TEXT PRIMARY KEY NOT NULL,
  user_id         TEXT NOT NULL,
  split_day_id    TEXT REFERENCES split_days (id) ON DELETE SET NULL,
  split_day_name  TEXT NOT NULL,
  started_at      TEXT NOT NULL,
  finished_at     TEXT,
  notes           TEXT,
  ${SYNC_COLUMNS}
);
CREATE INDEX IF NOT EXISTS idx_workout_logs_day ON workout_logs (split_day_id, started_at DESC);

CREATE TABLE IF NOT EXISTS set_logs (
  id                   TEXT PRIMARY KEY NOT NULL,
  workout_log_id       TEXT NOT NULL REFERENCES workout_logs (id) ON DELETE CASCADE,
  exercise_id          TEXT NOT NULL REFERENCES exercises (id),
  routine_exercise_id  TEXT REFERENCES routine_exercises (id) ON DELETE SET NULL,
  set_number           INTEGER NOT NULL CHECK (set_number >= 1),
  weight_kg            REAL NOT NULL DEFAULT 0 CHECK (weight_kg >= 0),
  reps                 INTEGER NOT NULL DEFAULT 0 CHECK (reps >= 0),
  is_completed         INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0, 1)),
  is_warmup            INTEGER NOT NULL DEFAULT 0 CHECK (is_warmup IN (0, 1)),
  rpe                  REAL CHECK (rpe IS NULL OR rpe BETWEEN 1 AND 10),
  completed_at         TEXT,
  ${SYNC_COLUMNS}
);
CREATE INDEX IF NOT EXISTS idx_set_logs_workout ON set_logs (workout_log_id, exercise_id, set_number);
CREATE INDEX IF NOT EXISTS idx_set_logs_exercise ON set_logs (exercise_id);

-- Cursor de sincronización por tabla (última updated_at descargada desde Supabase).
CREATE TABLE IF NOT EXISTS sync_state (
  table_name      TEXT PRIMARY KEY NOT NULL,
  last_pulled_at  TEXT
);
`;

/** Índice = versión destino - 1. Nunca editar una migración ya publicada: agregar una nueva. */
export const MIGRATIONS: readonly string[] = [MIGRATION_001];

/** Tablas sincronizables, en orden de dependencia (padres antes que hijos). */
export const SYNCED_TABLES = [
  'exercises',
  'split_configs',
  'split_days',
  'routine_exercises',
  'workout_logs',
  'set_logs',
] as const;

export type SyncedTable = (typeof SYNCED_TABLES)[number];
