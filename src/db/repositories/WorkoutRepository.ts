import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  ExerciseHistoryEntry,
  GripSelection,
  ISODateString,
  LastExerciseSession,
  NewSetLogDraft,
  NewWorkoutDraft,
  SetLog,
  UUID,
  WorkoutDetail,
  WorkoutExerciseGroup,
  WorkoutWithSets,
} from '../../types/types';
import { nowISO } from '../../utils/dates';
import { toGripType, toGripWidth } from '../../utils/grip';
import { generateId } from '../../utils/uuid';
import type { RecordSet } from '../../utils/personalRecords';
import type { BestLift } from '../../utils/rankings';
import { getPositionShift, type SessionExerciseOrder } from '../../utils/progressiveOverload';
import { calculateSessionMetrics } from '../../utils/workoutMetrics';
import {
  mapPrefixedExercise,
  mapSetLog,
  mapWorkoutLog,
  PREFIXED_EXERCISE_SELECT,
  toBit,
  type PrefixedExerciseRow,
  type SetLogRow,
  type WorkoutLogRow,
} from '../mappers';
import { runInTransaction } from '../transaction';

const MAX_PAGE_SIZE = 100;

/** Sesión finalizada, vigente y del usuario. */
const FINISHED_WORKOUT = 'w.user_id = $userId AND w.deleted_at IS NULL AND w.finished_at IS NOT NULL';

/** La sesión incluye al menos una serie completada del ejercicio. */
const PERFORMED_EXERCISE = `EXISTS (
  SELECT 1 FROM set_logs s
  WHERE s.workout_log_id = w.id AND s.exercise_id = $exerciseId
    AND s.deleted_at IS NULL AND s.is_completed = 1
    AND ($filterGrip = 0 OR (s.grip IS $grip AND s.grip_width IS $gripWidth))
)`;

/**
 * Parámetros del filtro por agarre. Sin `grip` no se filtra (cualquier agarre). Con `grip` se
 * exige el mismo agarre; `{ grip: null, gripWidth: null }` significa "sin agarre especificado".
 * `IS` compara NULL con NULL, a diferencia de `=`.
 */
const gripParams = (grip: GripSelection | undefined) => ({
  $filterGrip: grip ? 1 : 0,
  $grip: grip?.grip ?? null,
  $gripWidth: grip?.gripWidth ?? null,
});

type SetWithExerciseRow = SetLogRow & PrefixedExerciseRow;

export class WorkoutRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  // -------------------------------------------------------------------------
  // Lectura
  // -------------------------------------------------------------------------

  /**
   * Última sesión FINALIZADA donde el usuario completó al menos una serie del ejercicio,
   * con las series de ese ejercicio ordenadas por set_number.
   * Las sesiones activas (finished_at NULL) y las borradas se ignoran.
   *
   * El resultado se pasa directo a `calculateProgression(prescripción, result?.sets ?? [])`.
   */
  async getLastSessionForExercise(
    exerciseId: UUID,
    userId: UUID,
    /** Solo sesiones iniciadas antes de este momento (para buscar la anterior a otra). */
    before: ISODateString | null = null,
    /** Solo sesiones y series con este agarre. Sin valor: cualquier agarre. */
    grip?: GripSelection,
  ): Promise<LastExerciseSession | null> {
    const workout = await this.db.getFirstAsync<WorkoutLogRow>(
      `SELECT w.* FROM workout_logs w
       WHERE ${FINISHED_WORKOUT} AND ${PERFORMED_EXERCISE}
         AND ($before IS NULL OR w.started_at < $before)
       ORDER BY w.started_at DESC, w.finished_at DESC
       LIMIT 1`,
      { $userId: userId, $exerciseId: exerciseId, $before: before, ...gripParams(grip) },
    );
    if (!workout) return null;

    const [rows, order] = await Promise.all([
      this.loadSets([workout.id], exerciseId, grip),
      this.getExerciseOrder(workout.id),
    ]);
    return {
      workoutLog: mapWorkoutLog(workout),
      sets: rows.map(mapSetLog),
      positionShift: getPositionShift(exerciseId, order),
    };
  }

  /** Por ejercicio de la sesión: su lugar en la rutina y cuándo completó la primera serie. */
  async getExerciseOrder(workoutId: UUID): Promise<SessionExerciseOrder[]> {
    const rows = await this.db.getAllAsync<{
      exercise_id: string;
      planned_position: number | null;
      first_completed_at: string | null;
    }>(
      `SELECT s.exercise_id,
              MIN(re.position) AS planned_position,
              MIN(CASE WHEN s.is_completed = 1 THEN s.completed_at END) AS first_completed_at
       FROM set_logs s
       LEFT JOIN routine_exercises re ON re.id = s.routine_exercise_id
       WHERE s.workout_log_id = $workoutId AND s.deleted_at IS NULL
       GROUP BY s.exercise_id`,
      { $workoutId: workoutId },
    );
    return rows.map((r) => ({
      exerciseId: r.exercise_id,
      plannedPosition: r.planned_position,
      firstCompletedAt: r.first_completed_at,
    }));
  }

  /**
   * Historial reciente de un ejercicio (más reciente primero) con métricas por sesión:
   * volumen, reps totales, peso máximo y 1RM estimado. Para gráficos de evolución.
   */
  async getHistoryByExercise(
    exerciseId: UUID,
    userId: UUID,
    limit = 10,
  ): Promise<ExerciseHistoryEntry[]> {
    assertPageParam('limit', limit, 1, MAX_PAGE_SIZE);

    const workouts = await this.db.getAllAsync<WorkoutLogRow>(
      `SELECT w.* FROM workout_logs w
       WHERE ${FINISHED_WORKOUT} AND ${PERFORMED_EXERCISE}
       ORDER BY w.started_at DESC
       LIMIT $limit`,
      { $userId: userId, $exerciseId: exerciseId, $limit: limit, ...gripParams(undefined) },
    );

    const setsByWorkout = groupBy(
      (await this.loadSets(workouts.map((w) => w.id), exerciseId)).map(mapSetLog),
      (set) => set.workoutLogId,
    );

    return workouts.map((w) => {
      const sets = setsByWorkout.get(w.id) ?? [];
      return {
        workoutLogId: w.id,
        splitDayName: w.split_day_name,
        startedAt: w.started_at,
        // FINISHED_WORKOUT garantiza que no es null.
        finishedAt: w.finished_at ?? w.started_at,
        sets,
        ...calculateSessionMetrics(sets),
      };
    });
  }

  /**
   * Todas las series efectivas (completadas y sin calentamiento) de un ejercicio en sesiones
   * finalizadas, para calcular los récords personales. `excludeWorkoutId` deja afuera una
   * sesión (la que está en curso, si ya se había finalizado y se retomó).
   */
  async getRecordSets(exerciseId: UUID, userId: UUID, excludeWorkoutId: UUID | null = null): Promise<RecordSet[]> {
    const rows = await this.db.getAllAsync<{
      set_number: number;
      weight_kg: number;
      reps: number;
      workout_log_id: string;
      started_at: string;
      grip: string | null;
      grip_width: string | null;
    }>(
      `SELECT s.set_number, s.weight_kg, s.reps, s.workout_log_id, w.started_at, s.grip, s.grip_width
       FROM set_logs s JOIN workout_logs w ON w.id = s.workout_log_id
       WHERE ${FINISHED_WORKOUT} AND s.exercise_id = $exerciseId AND s.deleted_at IS NULL
         AND s.is_completed = 1 AND s.is_warmup = 0
         AND ($excludeWorkoutId IS NULL OR w.id != $excludeWorkoutId)
       ORDER BY w.started_at, s.set_number`,
      { $userId: userId, $exerciseId: exerciseId, $excludeWorkoutId: excludeWorkoutId },
    );
    return rows.map((r) => ({
      setNumber: r.set_number,
      weightKg: r.weight_kg,
      reps: r.reps,
      isCompleted: true,
      isWarmup: false,
      workoutLogId: r.workout_log_id,
      startedAt: r.started_at,
      grip: toGripType(r.grip),
      gripWidth: toGripWidth(r.grip_width),
    }));
  }

  /**
   * La mejor serie de cada ejercicio (la de mayor 1RM estimado con Epley, igual que
   * `estimateOneRepMax`) entre las series efectivas de sesiones finalizadas. Para los rangos.
   */
  async getBestLifts(userId: UUID): Promise<Record<UUID, BestLift>> {
    const rows = await this.db.getAllAsync<{ exercise_id: string; weight_kg: number; reps: number; e1rm: number }>(
      `SELECT exercise_id, weight_kg, reps, e1rm FROM (
         SELECT s.exercise_id, s.weight_kg, s.reps,
                CASE WHEN s.reps = 1 THEN s.weight_kg ELSE ROUND(s.weight_kg * (1 + s.reps / 30.0), 1) END AS e1rm,
                ROW_NUMBER() OVER (
                  PARTITION BY s.exercise_id
                  ORDER BY CASE WHEN s.reps = 1 THEN s.weight_kg ELSE ROUND(s.weight_kg * (1 + s.reps / 30.0), 1) END DESC,
                           s.weight_kg DESC, s.reps DESC
                ) AS position
         FROM set_logs s JOIN workout_logs w ON w.id = s.workout_log_id
         WHERE ${FINISHED_WORKOUT} AND s.deleted_at IS NULL
           AND s.is_completed = 1 AND s.is_warmup = 0 AND s.weight_kg > 0 AND s.reps >= 1
       ) WHERE position = 1`,
      { $userId: userId },
    );
    return Object.fromEntries(
      rows.map((r) => [r.exercise_id, { weightKg: r.weight_kg, reps: r.reps, oneRepMaxKg: r.e1rm }] as const),
    );
  }

  /** Inicio (ISO) de todas las sesiones vigentes del usuario, para detectar duplicados al importar. */
  async getWorkoutStartTimes(userId: UUID): Promise<ISODateString[]> {
    const rows = await this.db.getAllAsync<{ started_at: string }>(
      'SELECT started_at FROM workout_logs WHERE user_id = $userId AND deleted_at IS NULL',
      { $userId: userId },
    );
    return rows.map((r) => r.started_at);
  }

  /**
   * Inicio de cada sesión finalizada con al menos una serie completada (para rachas y
   * constancia). El día local se calcula en el cliente, en la zona horaria del teléfono.
   */
  async getTrainingStarts(userId: UUID): Promise<ISODateString[]> {
    const rows = await this.db.getAllAsync<{ started_at: string }>(
      `SELECT w.started_at FROM workout_logs w
       WHERE ${FINISHED_WORKOUT}
         AND EXISTS (
           SELECT 1 FROM set_logs s
           WHERE s.workout_log_id = w.id AND s.deleted_at IS NULL AND s.is_completed = 1
         )
       ORDER BY w.started_at`,
      { $userId: userId },
    );
    return rows.map((r) => r.started_at);
  }

  /** Sesiones finalizadas, más recientes primero, con sus series agrupadas por ejercicio. */
  async getWorkoutLogs(userId: UUID, limit = 20, offset = 0): Promise<WorkoutDetail[]> {
    assertPageParam('limit', limit, 1, MAX_PAGE_SIZE);
    assertPageParam('offset', offset, 0);

    const workouts = await this.db.getAllAsync<WorkoutLogRow>(
      `SELECT w.* FROM workout_logs w
       WHERE ${FINISHED_WORKOUT}
       ORDER BY w.started_at DESC
       LIMIT $limit OFFSET $offset`,
      { $userId: userId, $limit: limit, $offset: offset },
    );

    const rowsByWorkout = groupBy(
      await this.loadSets(workouts.map((w) => w.id)),
      (row) => row.workout_log_id,
    );

    return workouts.map((w) => ({
      ...mapWorkoutLog(w),
      exercises: groupByExercise(rowsByWorkout.get(w.id) ?? []),
    }));
  }

  /** Una sesión finalizada con sus series agrupadas por ejercicio (pantalla de detalle). */
  async getWorkoutDetail(workoutLogId: UUID, userId: UUID): Promise<WorkoutDetail | null> {
    const workout = await this.db.getFirstAsync<WorkoutLogRow>(
      `SELECT w.* FROM workout_logs w WHERE w.id = $id AND ${FINISHED_WORKOUT}`,
      { $id: workoutLogId, $userId: userId },
    );
    if (!workout) return null;
    return { ...mapWorkoutLog(workout), exercises: groupByExercise(await this.loadSets([workout.id])) };
  }

  /** Una sesión (activa o finalizada) con todas sus series. Útil para retomar una sesión. */
  async getWorkoutById(workoutLogId: UUID, userId: UUID): Promise<WorkoutWithSets | null> {
    const workout = await this.db.getFirstAsync<WorkoutLogRow>(
      `SELECT w.* FROM workout_logs w
       WHERE w.id = $id AND w.user_id = $userId AND w.deleted_at IS NULL`,
      { $id: workoutLogId, $userId: userId },
    );
    if (!workout) return null;

    const rows = await this.loadSets([workout.id]);
    return { ...mapWorkoutLog(workout), sets: rows.map(mapSetLog) };
  }

  /** La sesión en curso (sin finished_at) más reciente del usuario, para retomarla. */
  async getActiveWorkout(userId: UUID): Promise<WorkoutWithSets | null> {
    const workout = await this.db.getFirstAsync<{ id: string }>(
      `SELECT w.id FROM workout_logs w
       WHERE w.user_id = $userId AND w.deleted_at IS NULL AND w.finished_at IS NULL
       ORDER BY w.started_at DESC
       LIMIT 1`,
      { $userId: userId },
    );
    return workout ? this.getWorkoutById(workout.id, userId) : null;
  }

  /**
   * Series vigentes de varias sesiones, con su ejercicio.
   * Orden: sesión → ejercicio según la rutina (los agregados "al vuelo" al final,
   * por orden de aparición) → set_number.
   */
  private loadSets(
    workoutIds: UUID[],
    exerciseId: UUID | null = null,
    grip?: GripSelection,
  ): Promise<SetWithExerciseRow[]> {
    if (workoutIds.length === 0) return Promise.resolve([]);

    return this.db.getAllAsync<SetWithExerciseRow>(
      `SELECT s.*, ${PREFIXED_EXERCISE_SELECT}
       FROM set_logs s
       JOIN exercises e ON e.id = s.exercise_id
       LEFT JOIN routine_exercises re ON re.id = s.routine_exercise_id
       WHERE s.workout_log_id IN (SELECT value FROM json_each($workoutIds))
         AND s.deleted_at IS NULL
         AND ($exerciseId IS NULL OR s.exercise_id = $exerciseId)
         AND ($filterGrip = 0 OR (s.grip IS $grip AND s.grip_width IS $gripWidth))
       ORDER BY
         s.workout_log_id,
         re.position IS NULL,
         re.position,
         -- rowid = orden de inserción; created_at empata dentro de un mismo guardado.
         MIN(s.rowid) OVER (PARTITION BY s.workout_log_id, s.exercise_id),
         s.exercise_id,
         s.set_number`,
      { $workoutIds: JSON.stringify(workoutIds), $exerciseId: exerciseId, ...gripParams(grip) },
    );
  }

  // -------------------------------------------------------------------------
  // Escritura
  // -------------------------------------------------------------------------

  /**
   * Guarda una sesión completa (cabecera + series) en una sola transacción.
   * Se llama tanto durante la sesión activa (autosave) como al finalizarla.
   *
   * - Sin `draft.id` → crea la sesión. Con `draft.id` → la actualiza.
   * - Series con `id` se actualizan; sin `id` se crean.
   * - Series que existían y ya no vienen en `setLogs` se borran lógicamente.
   * - Todo lo que se toca queda con sync_status = 'pending'.
   */
  async saveWorkout(
    draft: NewWorkoutDraft,
    setLogs: readonly NewSetLogDraft[],
    userId: UUID,
  ): Promise<WorkoutWithSets> {
    const { startedAt, finishedAt } = validateWorkout(draft, setLogs);

    const workoutId = draft.id ?? generateId();
    const now = nowISO();

    await runInTransaction(this.db, async (txn) => {
      if (draft.id) {
        const existing = await txn.getFirstAsync<{ id: string }>(
          `SELECT id FROM workout_logs
           WHERE id = $id AND user_id = $userId AND deleted_at IS NULL`,
          { $id: workoutId, $userId: userId },
        );
        if (!existing) throw new Error(`La sesión ${workoutId} no existe.`);
      }

      await txn.runAsync(
        `INSERT INTO workout_logs
           (id, user_id, split_day_id, split_day_name, started_at, finished_at, notes,
            created_at, updated_at, deleted_at, sync_status)
         VALUES
           ($id, $userId, $splitDayId, $splitDayName, $startedAt, $finishedAt, $notes,
            $now, $now, NULL, 'pending')
         ON CONFLICT (id) DO UPDATE SET
           split_day_id = excluded.split_day_id,
           split_day_name = excluded.split_day_name,
           started_at = excluded.started_at,
           finished_at = excluded.finished_at,
           notes = excluded.notes,
           updated_at = excluded.updated_at,
           sync_status = 'pending'`,
        {
          $id: workoutId,
          $userId: userId,
          $splitDayId: draft.splitDayId,
          $splitDayName: draft.splitDayName.trim(),
          $startedAt: startedAt,
          $finishedAt: finishedAt,
          $notes: draft.notes?.trim() || null,
          $now: now,
        },
      );

      const keptSetIds: UUID[] = [];

      for (const set of setLogs) {
        const setId = set.id ?? generateId();
        const setType = set.setType ?? (set.isWarmup ? 'warmup' : 'normal');
        keptSetIds.push(setId);

        // completed_at: el valor explícito gana; si no, se conserva el que tenía
        // (o se usa "ahora" la primera vez que se marca). Sin completar → NULL.
        const result = await txn.runAsync(
          `INSERT INTO set_logs
             (id, workout_log_id, exercise_id, routine_exercise_id, set_number, weight_kg, reps,
              is_completed, is_warmup, set_type, rpe, completed_at, grip, grip_width,
              created_at, updated_at, deleted_at, sync_status)
           VALUES
             ($id, $workoutId, $exerciseId, $routineExerciseId, $setNumber, $weightKg, $reps,
              $isCompleted, $isWarmup, $setType, $rpe,
              CASE WHEN $isCompleted = 1 THEN COALESCE($completedAt, $now) END,
              $grip, $gripWidth,
              $now, $now, NULL, 'pending')
           ON CONFLICT (id) DO UPDATE SET
             exercise_id = excluded.exercise_id,
             routine_exercise_id = excluded.routine_exercise_id,
             set_number = excluded.set_number,
             weight_kg = excluded.weight_kg,
             reps = excluded.reps,
             is_completed = excluded.is_completed,
             is_warmup = excluded.is_warmup,
             set_type = excluded.set_type,
             rpe = excluded.rpe,
             grip = excluded.grip,
             grip_width = excluded.grip_width,
             completed_at = CASE WHEN excluded.is_completed = 1
               THEN COALESCE($completedAt, set_logs.completed_at, $now) END,
             updated_at = excluded.updated_at,
             deleted_at = NULL,
             sync_status = 'pending'
           WHERE set_logs.workout_log_id = excluded.workout_log_id`,
          {
            $id: setId,
            $workoutId: workoutId,
            $exerciseId: set.exerciseId,
            $routineExerciseId: set.routineExerciseId ?? null,
            $setNumber: set.setNumber,
            $weightKg: set.weightKg,
            $reps: set.reps,
            $isCompleted: toBit(set.isCompleted),
            $isWarmup: toBit(setType === 'warmup'),
            $setType: setType,
            $rpe: set.rpe ?? null,
            $grip: set.grip ?? null,
            $gripWidth: set.gripWidth ?? null,
            $completedAt: set.completedAt ? normalizeDate(set.completedAt, 'completedAt') : null,
            $now: now,
          },
        );
        // El WHERE del DO UPDATE impide mover una serie de otra sesión pasando su id.
        if (result.changes === 0) {
          throw new Error(`La serie ${setId} no pertenece a esta sesión.`);
        }
      }

      await txn.runAsync(
        `UPDATE set_logs
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE workout_log_id = $workoutId
           AND deleted_at IS NULL
           AND id NOT IN (SELECT value FROM json_each($keptIds))`,
        { $workoutId: workoutId, $keptIds: JSON.stringify(keptSetIds), $now: now },
      );
    });

    const saved = await this.getWorkoutById(workoutId, userId);
    if (!saved) throw new Error(`No se pudo leer la sesión guardada ${workoutId}.`);
    return saved;
  }

  /**
   * Borrado lógico de la sesión y en cascada de sus series.
   * @returns false si la sesión no existe, no es del usuario o ya estaba borrada.
   */
  async softDeleteWorkout(workoutLogId: UUID, userId: UUID): Promise<boolean> {
    const now = nowISO();
    let deleted = false;

    await runInTransaction(this.db, async (txn) => {
      const result = await txn.runAsync(
        `UPDATE workout_logs
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE id = $id AND user_id = $userId AND deleted_at IS NULL`,
        { $id: workoutLogId, $userId: userId, $now: now },
      );
      if (result.changes === 0) return;
      deleted = true;

      await txn.runAsync(
        `UPDATE set_logs
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE workout_log_id = $id AND deleted_at IS NULL`,
        { $id: workoutLogId, $now: now },
      );
    });

    return deleted;
  }

  /**
   * Borra lógicamente todo el historial (sesiones finalizadas y sus series) del usuario.
   * La sesión en curso, si hay, no se toca. Devuelve cuántas sesiones se borraron.
   */
  async softDeleteAllWorkouts(userId: UUID): Promise<number> {
    const now = nowISO();
    let deletedCount = 0;

    await runInTransaction(this.db, async (txn) => {
      // Primero las series: después ya no se podrían identificar por su sesión no borrada.
      await txn.runAsync(
        `UPDATE set_logs
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE deleted_at IS NULL
           AND workout_log_id IN (SELECT w.id FROM workout_logs w WHERE ${FINISHED_WORKOUT})`,
        { $userId: userId, $now: now },
      );
      const result = await txn.runAsync(
        `UPDATE workout_logs AS w
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE ${FINISHED_WORKOUT}`,
        { $userId: userId, $now: now },
      );
      deletedCount = result.changes;
    });

    return deletedCount;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function groupBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const list = map.get(key(item));
    if (list) list.push(item);
    else map.set(key(item), [item]);
  }
  return map;
}

/** Agrupa filas ya ordenadas por ejercicio, respetando el orden de aparición. */
function groupByExercise(rows: readonly SetWithExerciseRow[]): WorkoutExerciseGroup[] {
  const groups = new Map<UUID, WorkoutExerciseGroup>();
  for (const row of rows) {
    const set: SetLog = mapSetLog(row);
    const group = groups.get(row.exercise_id);
    if (group) group.sets.push(set);
    else groups.set(row.exercise_id, { exercise: mapPrefixedExercise(row), sets: [set] });
  }
  return [...groups.values()];
}

function assertPageParam(name: string, value: number, min: number, max = Number.MAX_SAFE_INTEGER): void {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new RangeError(`${name} inválido: ${value}`);
  }
}

/** Normaliza cualquier fecha ISO al formato canónico de nowISO() (UTC con milisegundos). */
function normalizeDate(value: string, field: string): string {
  const time = Date.parse(value);
  if (Number.isNaN(time)) throw new Error(`Fecha inválida en ${field}: ${value}`);
  return new Date(time).toISOString();
}

function validateWorkout(
  draft: NewWorkoutDraft,
  setLogs: readonly NewSetLogDraft[],
): { startedAt: string; finishedAt: string | null } {
  if (draft.splitDayName.trim().length === 0) throw new Error('La sesión necesita un nombre.');

  const startedAt = normalizeDate(draft.startedAt, 'startedAt');
  const finishedAt = draft.finishedAt ? normalizeDate(draft.finishedAt, 'finishedAt') : null;
  if (finishedAt !== null && finishedAt < startedAt) {
    throw new Error('La sesión no puede terminar antes de empezar.');
  }

  const seen = new Set<string>();
  for (const set of setLogs) {
    if (!Number.isInteger(set.setNumber) || set.setNumber < 1) {
      throw new Error(`Número de serie inválido: ${set.setNumber}`);
    }
    if (!Number.isFinite(set.weightKg) || set.weightKg < 0) {
      throw new Error(`Peso inválido en la serie ${set.setNumber}: ${set.weightKg}`);
    }
    if (!Number.isInteger(set.reps) || set.reps < 0) {
      throw new Error(`Repeticiones inválidas en la serie ${set.setNumber}: ${set.reps}`);
    }
    if (set.rpe != null && (set.rpe < 1 || set.rpe > 10)) {
      throw new Error(`RPE inválido en la serie ${set.setNumber}: ${set.rpe}`);
    }
    if (set.grip != null && toGripType(set.grip) === null) throw new Error(`Agarre inválido en la serie ${set.setNumber}.`);
    if (set.gripWidth != null && toGripWidth(set.gripWidth) === null) {
      throw new Error(`Ancho de agarre inválido en la serie ${set.setNumber}.`);
    }
    const key = `${set.exerciseId}#${set.setNumber}`;
    if (seen.has(key)) throw new Error(`Serie ${set.setNumber} repetida para el mismo ejercicio.`);
    seen.add(key);
  }

  return { startedAt, finishedAt };
}
