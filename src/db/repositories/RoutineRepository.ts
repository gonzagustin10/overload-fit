import type { SQLiteDatabase } from 'expo-sqlite';

import type {
  RoutineExerciseDraft,
  SplitDayWithExercises,
  SplitDraft,
  SplitWithDays,
  UUID,
} from '../../types/types';
import { nowISO } from '../../utils/dates';
import { toGripType, toGripWidth } from '../../utils/grip';
import { normalizeSupersetGroups } from '../../utils/supersets';
import { generateId } from '../../utils/uuid';
import {
  mapPrefixedExercise,
  mapRoutineExercise,
  mapSplitConfig,
  mapSplitDay,
  PREFIXED_EXERCISE_SELECT,
  toBit,
  type PrefixedExerciseRow,
  type RoutineExerciseRow,
  type SplitConfigRow,
  type SplitDayRow,
} from '../mappers';
import { runInTransaction } from '../transaction';

const MAX_DAYS = 7;
const MAX_SETS = 20;

/** Filtros fijos para cargar rutinas (nunca se interpolan datos del usuario). */
const SPLIT_FILTERS = {
  byUser: 's.user_id = $userId',
  byId: 's.id = $splitId AND s.user_id = $userId',
} as const;

type SplitFilter = keyof typeof SPLIT_FILTERS;

export class RoutineRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  // -------------------------------------------------------------------------
  // Lectura
  // -------------------------------------------------------------------------

  /** Todas las rutinas activas del usuario con sus días y ejercicios. La activa primero. */
  getAll(userId: UUID): Promise<SplitWithDays[]> {
    return this.loadSplits('byUser', { $userId: userId });
  }

  async getById(splitId: UUID, userId: UUID): Promise<SplitWithDays | null> {
    const [split] = await this.loadSplits('byId', { $userId: userId, $splitId: splitId });
    return split ?? null;
  }

  /** Un día vigente (de una rutina vigente del usuario) con sus ejercicios, en orden. */
  async getDayById(dayId: UUID, userId: UUID): Promise<SplitDayWithExercises | null> {
    const params = { $dayId: dayId, $userId: userId };
    const where = `d.id = $dayId AND s.user_id = $userId AND s.deleted_at IS NULL AND d.deleted_at IS NULL`;

    const day = await this.db.getFirstAsync<SplitDayRow>(
      `SELECT d.* FROM split_days d
       JOIN split_configs s ON s.id = d.split_id
       WHERE ${where}`,
      params,
    );
    if (!day) return null;

    const rows = await this.db.getAllAsync<RoutineExerciseRow & PrefixedExerciseRow>(
      `SELECT re.*, ${PREFIXED_EXERCISE_SELECT}
       FROM routine_exercises re
       JOIN split_days d ON d.id = re.split_day_id
       JOIN split_configs s ON s.id = d.split_id
       JOIN exercises e ON e.id = re.exercise_id
       WHERE ${where} AND re.deleted_at IS NULL
       ORDER BY re.position`,
      params,
    );

    return {
      ...mapSplitDay(day),
      exercises: rows.map((row) => ({ ...mapRoutineExercise(row), exercise: mapPrefixedExercise(row) })),
    };
  }

  /**
   * 3 consultas en total (splits, días, ejercicios) sin importar cuántas rutinas haya,
   * y se arma el árbol en memoria. Evita el problema N+1.
   */
  private async loadSplits(
    filter: SplitFilter,
    params: Record<string, string>,
  ): Promise<SplitWithDays[]> {
    const where = `${SPLIT_FILTERS[filter]} AND s.deleted_at IS NULL`;

    const [splitRows, dayRows, exerciseRows] = await Promise.all([
      this.db.getAllAsync<SplitConfigRow>(
        `SELECT s.* FROM split_configs s
         WHERE ${where}
         ORDER BY s.is_active DESC, s.created_at DESC`,
        params,
      ),
      this.db.getAllAsync<SplitDayRow>(
        `SELECT d.* FROM split_days d
         JOIN split_configs s ON s.id = d.split_id
         WHERE ${where} AND d.deleted_at IS NULL
         ORDER BY d.split_id, d.day_order`,
        params,
      ),
      this.db.getAllAsync<RoutineExerciseRow & PrefixedExerciseRow>(
        `SELECT re.*, ${PREFIXED_EXERCISE_SELECT}
         FROM routine_exercises re
         JOIN split_days d ON d.id = re.split_day_id
         JOIN split_configs s ON s.id = d.split_id
         JOIN exercises e ON e.id = re.exercise_id
         WHERE ${where} AND d.deleted_at IS NULL AND re.deleted_at IS NULL
         ORDER BY re.split_day_id, re.position`,
        params,
      ),
    ]);

    const exercisesByDay = new Map<UUID, SplitDayWithExercises['exercises']>();
    for (const row of exerciseRows) {
      const list = exercisesByDay.get(row.split_day_id) ?? [];
      list.push({ ...mapRoutineExercise(row), exercise: mapPrefixedExercise(row) });
      exercisesByDay.set(row.split_day_id, list);
    }

    const daysBySplit = new Map<UUID, SplitDayWithExercises[]>();
    for (const row of dayRows) {
      const list = daysBySplit.get(row.split_id) ?? [];
      list.push({ ...mapSplitDay(row), exercises: exercisesByDay.get(row.id) ?? [] });
      daysBySplit.set(row.split_id, list);
    }

    return splitRows.map((row) => ({
      ...mapSplitConfig(row),
      days: daysBySplit.get(row.id) ?? [],
    }));
  }

  // -------------------------------------------------------------------------
  // Escritura
  // -------------------------------------------------------------------------

  /**
   * Guarda una rutina completa (split + días + ejercicios) en una sola transacción.
   *
   * - Sin `draft.id` → crea la rutina. Con `draft.id` → la actualiza.
   * - Días y ejercicios con `id` se actualizan; sin `id` se crean.
   * - Días y ejercicios que existían y ya no vienen en el draft se borran lógicamente.
   * - El orden (day_order / position) es el índice en los arrays.
   * - Si `isActive`, desactiva el resto de las rutinas del usuario.
   *
   * Todo lo que se toca queda con sync_status = 'pending'.
   */
  async save(draft: SplitDraft, userId: UUID): Promise<SplitWithDays> {
    validateDraft(draft);

    const splitId = draft.id ?? generateId();
    const now = nowISO();

    await runInTransaction(this.db, async (txn) => {
      if (draft.id) {
        const existing = await txn.getFirstAsync<{ id: string }>(
          `SELECT id FROM split_configs
           WHERE id = $splitId AND user_id = $userId AND deleted_at IS NULL`,
          { $splitId: splitId, $userId: userId },
        );
        if (!existing) throw new Error(`La rutina ${splitId} no existe.`);
      }

      if (draft.isActive) {
        await txn.runAsync(
          `UPDATE split_configs
           SET is_active = 0, updated_at = $now, sync_status = 'pending'
           WHERE user_id = $userId AND id != $splitId AND is_active = 1 AND deleted_at IS NULL`,
          { $userId: userId, $splitId: splitId, $now: now },
        );
      }

      await txn.runAsync(
        `INSERT INTO split_configs
           (id, user_id, name, template, days_per_week, is_active,
            created_at, updated_at, deleted_at, sync_status)
         VALUES
           ($id, $userId, $name, $template, $daysPerWeek, $isActive, $now, $now, NULL, 'pending')
         ON CONFLICT (id) DO UPDATE SET
           name = excluded.name,
           template = excluded.template,
           days_per_week = excluded.days_per_week,
           is_active = excluded.is_active,
           updated_at = excluded.updated_at,
           sync_status = 'pending'`,
        {
          $id: splitId,
          $userId: userId,
          $name: draft.name.trim(),
          $template: draft.template,
          $daysPerWeek: draft.days.length,
          $isActive: toBit(draft.isActive),
          $now: now,
        },
      );

      const keptDayIds: UUID[] = [];
      const keptRoutineExerciseIds: UUID[] = [];

      for (const [dayOrder, day] of draft.days.entries()) {
        const dayId = day.id ?? generateId();
        keptDayIds.push(dayId);

        // El WHERE del DO UPDATE impide "robar" un día de otra rutina pasando su id.
        const dayResult = await txn.runAsync(
          `INSERT INTO split_days
             (id, split_id, name, day_order, created_at, updated_at, deleted_at, sync_status)
           VALUES ($id, $splitId, $name, $dayOrder, $now, $now, NULL, 'pending')
           ON CONFLICT (id) DO UPDATE SET
             name = excluded.name,
             day_order = excluded.day_order,
             updated_at = excluded.updated_at,
             deleted_at = NULL,
             sync_status = 'pending'
           WHERE split_days.split_id = excluded.split_id`,
          { $id: dayId, $splitId: splitId, $name: day.name.trim(), $dayOrder: dayOrder, $now: now },
        );
        if (dayResult.changes === 0) {
          throw new Error(`El día ${dayId} no pertenece a esta rutina.`);
        }

        // Una superserie partida al mover o quitar ejercicios se separa (ver supersets.ts).
        for (const [position, exercise] of normalizeSupersetGroups(day.exercises).entries()) {
          const routineExerciseId = exercise.id ?? generateId();
          keptRoutineExerciseIds.push(routineExerciseId);

          const exerciseResult = await txn.runAsync(
            `INSERT INTO routine_exercises
               (id, split_day_id, exercise_id, position, target_sets, rep_range_min, rep_range_max,
                rest_seconds, weight_increment_kg, notes, superset_group, grip, grip_width,
                created_at, updated_at, deleted_at, sync_status)
             VALUES
               ($id, $splitDayId, $exerciseId, $position, $targetSets, $repMin, $repMax,
                $restSeconds, $increment, $notes, $supersetGroup, $grip, $gripWidth,
                $now, $now, NULL, 'pending')
             ON CONFLICT (id) DO UPDATE SET
               exercise_id = excluded.exercise_id,
               position = excluded.position,
               target_sets = excluded.target_sets,
               rep_range_min = excluded.rep_range_min,
               rep_range_max = excluded.rep_range_max,
               rest_seconds = excluded.rest_seconds,
               weight_increment_kg = excluded.weight_increment_kg,
               notes = excluded.notes,
               superset_group = excluded.superset_group,
               grip = excluded.grip,
               grip_width = excluded.grip_width,
               updated_at = excluded.updated_at,
               deleted_at = NULL,
               sync_status = 'pending'
             WHERE routine_exercises.split_day_id = excluded.split_day_id`,
            {
              $id: routineExerciseId,
              $splitDayId: dayId,
              $exerciseId: exercise.exerciseId,
              $position: position,
              $targetSets: exercise.targetSets,
              $repMin: exercise.repRangeMin,
              $repMax: exercise.repRangeMax,
              $restSeconds: exercise.restSeconds,
              $increment: exercise.weightIncrementKg ?? null,
              $notes: exercise.notes?.trim() || null,
              $supersetGroup: exercise.supersetGroup ?? null,
              $grip: exercise.grip ?? null,
              $gripWidth: exercise.gripWidth ?? null,
              $now: now,
            },
          );
          if (exerciseResult.changes === 0) {
            throw new Error(`El ejercicio de rutina ${routineExerciseId} no pertenece a este día.`);
          }
        }
      }

      // Borrado lógico de lo que se quitó en el editor. La lista de IDs viaja como un
      // único parámetro JSON (json_each) en vez de armar placeholders dinámicos.
      await txn.runAsync(
        `UPDATE routine_exercises
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE deleted_at IS NULL
           AND split_day_id IN (SELECT id FROM split_days WHERE split_id = $splitId)
           AND id NOT IN (SELECT value FROM json_each($keptIds))`,
        { $splitId: splitId, $keptIds: JSON.stringify(keptRoutineExerciseIds), $now: now },
      );

      await txn.runAsync(
        `UPDATE split_days
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE deleted_at IS NULL
           AND split_id = $splitId
           AND id NOT IN (SELECT value FROM json_each($keptIds))`,
        { $splitId: splitId, $keptIds: JSON.stringify(keptDayIds), $now: now },
      );
    });

    const saved = await this.getById(splitId, userId);
    if (!saved) throw new Error(`No se pudo leer la rutina guardada ${splitId}.`);
    return saved;
  }

  /**
   * Marca una rutina como la activa y desactiva el resto del usuario.
   * @returns false si la rutina no existe, no es del usuario o está borrada.
   */
  async setActive(splitId: UUID, userId: UUID): Promise<boolean> {
    const now = nowISO();
    let updated = false;

    await runInTransaction(this.db, async (txn) => {
      const exists = await txn.getFirstAsync<{ id: string }>(
        `SELECT id FROM split_configs
         WHERE id = $splitId AND user_id = $userId AND deleted_at IS NULL`,
        { $splitId: splitId, $userId: userId },
      );
      if (!exists) return;
      updated = true;

      // Solo se tocan las filas que realmente cambian (evita syncs innecesarios).
      await txn.runAsync(
        `UPDATE split_configs
         SET is_active = (id = $splitId), updated_at = $now, sync_status = 'pending'
         WHERE user_id = $userId AND deleted_at IS NULL AND is_active != (id = $splitId)`,
        { $splitId: splitId, $userId: userId, $now: now },
      );
    });

    return updated;
  }

  /**
   * Borrado lógico de la rutina y en cascada de sus días y ejercicios
   * (para que el borrado de cada tabla se propague en el sync).
   * El historial de entrenamientos (workout_logs / set_logs) no se toca.
   *
   * @returns false si la rutina no existe o ya estaba borrada.
   */
  async softDelete(splitId: UUID, userId: UUID): Promise<boolean> {
    const now = nowISO();
    let deleted = false;

    await runInTransaction(this.db, async (txn) => {
      const result = await txn.runAsync(
        `UPDATE split_configs
         SET deleted_at = $now, updated_at = $now, is_active = 0, sync_status = 'pending'
         WHERE id = $splitId AND user_id = $userId AND deleted_at IS NULL`,
        { $splitId: splitId, $userId: userId, $now: now },
      );
      if (result.changes === 0) return;
      deleted = true;

      await txn.runAsync(
        `UPDATE routine_exercises
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE deleted_at IS NULL
           AND split_day_id IN (SELECT id FROM split_days WHERE split_id = $splitId)`,
        { $splitId: splitId, $now: now },
      );

      await txn.runAsync(
        `UPDATE split_days
         SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE deleted_at IS NULL AND split_id = $splitId`,
        { $splitId: splitId, $now: now },
      );
    });

    return deleted;
  }
}

// ---------------------------------------------------------------------------
// Validación (antes de abrir la transacción, con mensajes claros para la UI)
// ---------------------------------------------------------------------------

function validateDraft(draft: SplitDraft): void {
  if (draft.name.trim().length === 0) throw new Error('La rutina necesita un nombre.');
  if (draft.days.length < 1 || draft.days.length > MAX_DAYS) {
    throw new Error(`La rutina debe tener entre 1 y ${MAX_DAYS} días.`);
  }

  for (const day of draft.days) {
    if (day.name.trim().length === 0) throw new Error('Todos los días necesitan un nombre.');
    for (const exercise of day.exercises) validateRoutineExercise(exercise, day.name);
  }
}

function validateRoutineExercise(e: RoutineExerciseDraft, dayName: string): void {
  const where = `(${dayName})`;
  if (!Number.isInteger(e.targetSets) || e.targetSets < 1 || e.targetSets > MAX_SETS) {
    throw new Error(`Las series deben estar entre 1 y ${MAX_SETS} ${where}.`);
  }
  if (!Number.isInteger(e.repRangeMin) || !Number.isInteger(e.repRangeMax) || e.repRangeMin < 1) {
    throw new Error(`El rango de repeticiones debe ser de enteros positivos ${where}.`);
  }
  if (e.repRangeMax < e.repRangeMin) {
    throw new Error(`El máximo de repeticiones no puede ser menor al mínimo ${where}.`);
  }
  if (!Number.isInteger(e.restSeconds) || e.restSeconds < 0) {
    throw new Error(`El descanso debe ser un número de segundos válido ${where}.`);
  }
  if (e.weightIncrementKg != null && e.weightIncrementKg <= 0) {
    throw new Error(`El incremento de peso debe ser mayor a 0 ${where}.`);
  }
  if (e.grip != null && toGripType(e.grip) === null) throw new Error(`Agarre inválido ${where}.`);
  if (e.gripWidth != null && toGripWidth(e.gripWidth) === null) throw new Error(`Ancho de agarre inválido ${where}.`);
}
