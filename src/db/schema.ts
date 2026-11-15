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

/**
 * Perfil (una fila por usuario, id = user_id) y registros de peso corporal.
 * body_weight_logs no tiene UNIQUE por fecha a propósito: dos dispositivos offline pueden
 * registrar el mismo día y el índice haría fallar el sync. El repositorio reemplaza el
 * registro del día y, al leer, si hay más de uno gana el último modificado.
 */
const MIGRATION_002 = `
CREATE TABLE IF NOT EXISTS user_profiles (
  id                       TEXT PRIMARY KEY NOT NULL,
  user_id                  TEXT NOT NULL,
  sex                      TEXT CHECK (sex IS NULL OR sex IN ('male', 'female')),
  experience               TEXT CHECK (experience IS NULL OR experience IN ('never', 'beginner', 'intermediate', 'advanced')),
  weight_unit              TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb')),
  default_rest_seconds     INTEGER NOT NULL DEFAULT 90 CHECK (default_rest_seconds BETWEEN 0 AND 600),
  rpe_enabled              INTEGER NOT NULL DEFAULT 0 CHECK (rpe_enabled IN (0, 1)),
  training_location        TEXT CHECK (training_location IS NULL OR training_location IN ('commercial_gym', 'small_gym', 'home_dumbbells', 'bodyweight')),
  injuries                 TEXT NOT NULL DEFAULT '[]',
  onboarding_completed_at  TEXT,
  ${SYNC_COLUMNS}
);

CREATE TABLE IF NOT EXISTS body_weight_logs (
  id         TEXT PRIMARY KEY NOT NULL,
  user_id    TEXT NOT NULL,
  logged_on  TEXT NOT NULL,
  weight_kg  REAL NOT NULL CHECK (weight_kg > 0 AND weight_kg < 500),
  ${SYNC_COLUMNS}
);
CREATE INDEX IF NOT EXISTS idx_body_weight_logs_user ON body_weight_logs (user_id, logged_on);
`;

/**
 * Nota del usuario por ejercicio (técnica, ajuste de la máquina…). Como el peso corporal, sin
 * UNIQUE (usuario, ejercicio): dos dispositivos offline pueden crear la suya; al leer gana la
 * última modificada.
 */
const MIGRATION_003 = `
CREATE TABLE IF NOT EXISTS exercise_notes (
  id           TEXT PRIMARY KEY NOT NULL,
  user_id      TEXT NOT NULL,
  exercise_id  TEXT NOT NULL REFERENCES exercises (id),
  note         TEXT NOT NULL,
  ${SYNC_COLUMNS}
);
CREATE INDEX IF NOT EXISTS idx_exercise_notes_user ON exercise_notes (user_id, exercise_id);
`;

/**
 * Tipo de serie (normal, calentamiento, descendente, al fallo) y superseries.
 * is_warmup se mantiene (= set_type 'warmup') para compatibilidad con versiones anteriores.
 */
const MIGRATION_004 = `
ALTER TABLE set_logs ADD COLUMN set_type TEXT NOT NULL DEFAULT 'normal'
  CHECK (set_type IN ('normal', 'warmup', 'drop', 'failure'));
UPDATE set_logs SET set_type = 'warmup' WHERE is_warmup = 1;
ALTER TABLE routine_exercises ADD COLUMN superset_group INTEGER
  CHECK (superset_group IS NULL OR superset_group >= 1);
`;

/**
 * Agarre (prono/supino/neutro/mixto) y ancho (cerrado/medio/ancho). En la rutina es el agarre
 * planificado; en la serie, el realizado. NULL = sin especificar (todo lo registrado antes).
 */
const MIGRATION_005 = `
ALTER TABLE routine_exercises ADD COLUMN grip TEXT
  CHECK (grip IS NULL OR grip IN ('pronated', 'supinated', 'neutral', 'mixed'));
ALTER TABLE routine_exercises ADD COLUMN grip_width TEXT
  CHECK (grip_width IS NULL OR grip_width IN ('narrow', 'medium', 'wide'));
ALTER TABLE set_logs ADD COLUMN grip TEXT
  CHECK (grip IS NULL OR grip IN ('pronated', 'supinated', 'neutral', 'mixed'));
ALTER TABLE set_logs ADD COLUMN grip_width TEXT
  CHECK (grip_width IS NULL OR grip_width IN ('narrow', 'medium', 'wide'));
`;

/** Índice = versión destino - 1. Nunca editar una migración ya publicada: agregar una nueva. */
export const MIGRATIONS: readonly string[] = [MIGRATION_001, MIGRATION_002, MIGRATION_003, MIGRATION_004, MIGRATION_005];

/** Tablas sincronizables, en orden de dependencia (padres antes que hijos). */
export const SYNCED_TABLES = [
  'exercises',
  'split_configs',
  'split_days',
  'routine_exercises',
  'workout_logs',
  'set_logs',
  'user_profiles',
  'body_weight_logs',
  'exercise_notes',
] as const;

export type SyncedTable = (typeof SYNCED_TABLES)[number];
