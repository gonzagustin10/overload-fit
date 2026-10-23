import type { NewSetLogDraft, NewWorkoutDraft } from '../../../types/types';
import { calculateProgression } from '../../../utils/progressiveOverload';
import { createTestDatabase } from '../../testing/createTestDatabase';
import { WorkoutRepository } from '../WorkoutRepository';

// expo-crypto es nativo: en Node se reemplaza por node:crypto.
jest.mock('../../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';

// IDs del catálogo base (src/db/seedExercises.ts)
const PRESS_INCLINADO = '00000000-0000-4000-8000-000000000002';
const JALON = '00000000-0000-4000-8000-000000000007';
const VUELOS = '00000000-0000-4000-8000-00000000000f';

type Db = ReturnType<typeof createTestDatabase>;

const workout = (day: number, finished = true): NewWorkoutDraft => ({
  splitDayId: null,
  splitDayName: 'Torso A',
  startedAt: `2026-10-0${day}T10:00:00.000Z`,
  finishedAt: finished ? `2026-10-0${day}T11:00:00.000Z` : null,
});

const sets = (
  exerciseId: string,
  weightKg: number,
  reps: readonly number[],
  extra: Partial<NewSetLogDraft> = {},
): NewSetLogDraft[] =>
  reps.map((r, i) => ({ exerciseId, setNumber: i + 1, weightKg, reps: r, isCompleted: true, ...extra }));

describe('WorkoutRepository', () => {
  let db: Db;
  let repo: WorkoutRepository;

  beforeEach(() => {
    db = createTestDatabase();
    repo = new WorkoutRepository(db);
  });

  describe('saveWorkout', () => {
    it('guarda una sesión activa con múltiples series, pendiente de sync', async () => {
      const saved = await repo.saveWorkout(
        workout(1, false),
        [
          ...sets(PRESS_INCLINADO, 20, [10], { isWarmup: true }).map((s) => ({ ...s, setNumber: 1 })),
          ...sets(PRESS_INCLINADO, 30, [8, 7]).map((s) => ({ ...s, setNumber: s.setNumber + 1 })),
          { exerciseId: JALON, setNumber: 1, weightKg: 50, reps: 0, isCompleted: false },
        ],
        USER,
      );

      expect(saved.finishedAt).toBeNull();
      expect(saved.sets).toHaveLength(4);
      expect(saved.sets.filter((s) => s.exerciseId === PRESS_INCLINADO).map((s) => s.setNumber)).toEqual([
        1, 2, 3,
      ]);

      const jalon = saved.sets.find((s) => s.exerciseId === JALON);
      expect(jalon).toMatchObject({ isCompleted: false, completedAt: null });
      expect(saved.sets.filter((s) => s.isCompleted).every((s) => s.completedAt !== null)).toBe(true);

      const statuses = await db.getAllAsync<{ sync_status: string }>(
        `SELECT sync_status FROM workout_logs UNION ALL SELECT sync_status FROM set_logs`,
        {},
      );
      expect(statuses).toHaveLength(5);
      expect(statuses.every((r) => r.sync_status === 'pending')).toBe(true);
    });

    it('actualiza la sesión activa: edita series, agrega, quita y la finaliza', async () => {
      const active = await repo.saveWorkout(workout(1, false), sets(PRESS_INCLINADO, 30, [8, 7]), USER);
      const [first, second] = active.sets;
      if (!first || !second) throw new Error('faltan series');

      const finished = await repo.saveWorkout(
        { ...workout(1), id: active.id, notes: '  buen día ' },
        [
          // Se edita la primera conservando su completed_at; la segunda se quita.
          { ...sets(PRESS_INCLINADO, 32.5, [8])[0]!, id: first.id },
          ...sets(JALON, 50, [10, 10]),
        ],
        USER,
      );

      expect(finished.id).toBe(active.id);
      expect(finished.finishedAt).toBe('2026-10-01T11:00:00.000Z');
      expect(finished.notes).toBe('buen día');
      expect(finished.sets.map((s) => [s.exerciseId, s.weightKg])).toEqual([
        [PRESS_INCLINADO, 32.5],
        [JALON, 50],
        [JALON, 50],
      ]);
      expect(finished.sets[0]?.completedAt).toBe(first.completedAt);

      const removed = await db.getFirstAsync<{ deleted_at: string | null }>(
        'SELECT deleted_at FROM set_logs WHERE id = $id',
        { $id: second.id },
      );
      expect(removed?.deleted_at).not.toBeNull();
    });

    it('no permite editar la sesión de otro usuario ni robar sus series', async () => {
      const foreign = await repo.saveWorkout(workout(1), sets(PRESS_INCLINADO, 30, [8]), OTHER_USER);

      await expect(repo.saveWorkout({ ...workout(1), id: foreign.id }, [], USER)).rejects.toThrow(
        'no existe',
      );
      await expect(
        repo.saveWorkout(workout(2), [{ ...sets(JALON, 50, [10])[0]!, id: foreign.sets[0]!.id }], USER),
      ).rejects.toThrow('no pertenece');

      // La transacción fallida no dejó nada a medias.
      expect(await repo.getWorkoutLogs(USER)).toEqual([]);
      expect((await repo.getWorkoutById(foreign.id, OTHER_USER))?.sets[0]?.exerciseId).toBe(PRESS_INCLINADO);
    });

    it('valida los datos antes de escribir', async () => {
      await expect(
        repo.saveWorkout({ ...workout(1), finishedAt: '2026-10-01T09:00:00.000Z' }, [], USER),
      ).rejects.toThrow('terminar antes de empezar');
      await expect(repo.saveWorkout(workout(1), sets(JALON, -5, [10]), USER)).rejects.toThrow('Peso');
      await expect(
        repo.saveWorkout(workout(1), [...sets(JALON, 50, [10]), ...sets(JALON, 50, [10])], USER),
      ).rejects.toThrow('repetida');
    });
  });

  describe('getLastSessionForExercise', () => {
    it('devuelve la última sesión finalizada, ignorando activas, borradas y ajenas', async () => {
      await repo.saveWorkout(workout(1), sets(PRESS_INCLINADO, 40, [8, 8, 7]), USER);
      const expected = await repo.saveWorkout(
        workout(2),
        // Se guardan desordenadas para verificar el orden por set_number.
        sets(PRESS_INCLINADO, 42.5, [8, 8, 8]).reverse(),
        USER,
      );
      // Más nuevas pero no válidas:
      await repo.saveWorkout(workout(3), sets(JALON, 50, [10]), USER); // otro ejercicio
      await repo.saveWorkout(workout(4), sets(PRESS_INCLINADO, 45, [6]), OTHER_USER); // otro usuario
      await repo.saveWorkout(workout(5, false), sets(PRESS_INCLINADO, 45, [6]), USER); // activa
      await repo.saveWorkout(
        workout(6),
        sets(PRESS_INCLINADO, 45, [0], { isCompleted: false }), // sin series completadas
        USER,
      );
      const deleted = await repo.saveWorkout(workout(7), sets(PRESS_INCLINADO, 50, [8]), USER);
      await repo.softDeleteWorkout(deleted.id, USER);

      const last = await repo.getLastSessionForExercise(PRESS_INCLINADO, USER);

      expect(last?.workoutLog.id).toBe(expected.id);
      expect(last?.sets.map((s) => s.setNumber)).toEqual([1, 2, 3]);
      expect(last?.sets.every((s) => s.exerciseId === PRESS_INCLINADO && s.weightKg === 42.5)).toBe(true);
    });

    it('devuelve null sin historial', async () => {
      expect(await repo.getLastSessionForExercise(PRESS_INCLINADO, USER)).toBeNull();
    });

    it('alimenta directamente el algoritmo de sobrecarga progresiva', async () => {
      await repo.saveWorkout(
        workout(1),
        [...sets(PRESS_INCLINADO, 20, [10], { isWarmup: true }), ...sets(PRESS_INCLINADO, 40, [8, 8, 8]).map((s) => ({ ...s, setNumber: s.setNumber + 1 }))],
        USER,
      );

      const last = await repo.getLastSessionForExercise(PRESS_INCLINADO, USER);
      const suggestion = calculateProgression(
        { exerciseId: PRESS_INCLINADO, targetSets: 3, repRangeMin: 6, repRangeMax: 8, weightIncrementKg: null },
        last?.sets ?? [],
      );

      expect(suggestion.action).toBe('increase_weight');
      expect(suggestion.suggestedWeightKg).toBe(42.5);
    });
  });

  describe('getHistoryByExercise', () => {
    it('devuelve las sesiones más recientes primero con métricas por sesión', async () => {
      await repo.saveWorkout(workout(1), sets(PRESS_INCLINADO, 40, [8, 8, 7]), USER);
      await repo.saveWorkout(
        workout(2),
        [...sets(PRESS_INCLINADO, 42.5, [6, 6]), ...sets(VUELOS, 10, [15])],
        USER,
      );
      await repo.saveWorkout(workout(3), sets(PRESS_INCLINADO, 42.5, [7, 6]), USER);

      const history = await repo.getHistoryByExercise(PRESS_INCLINADO, USER, 2);

      expect(history.map((h) => h.startedAt)).toEqual([
        '2026-10-03T10:00:00.000Z',
        '2026-10-02T10:00:00.000Z',
      ]);
      expect(history[1]).toMatchObject({
        workingSets: 2,
        totalReps: 12,
        totalVolumeKg: 510,
        topWeightKg: 42.5,
        estimatedOneRepMaxKg: 51,
      });
      // Solo las series de ese ejercicio.
      expect(history[1]?.sets.every((s) => s.exerciseId === PRESS_INCLINADO)).toBe(true);
    });
  });

  describe('getRecordSets', () => {
    it('trae solo series efectivas de sesiones finalizadas, en orden', async () => {
      const first = await repo.saveWorkout(workout(1), sets(PRESS_INCLINADO, 30, [8, 7]), USER);
      await repo.saveWorkout(
        workout(2),
        [
          ...sets(PRESS_INCLINADO, 20, [10], { isWarmup: true }),
          ...sets(PRESS_INCLINADO, 32.5, [6, 0], { isCompleted: false }).map((s) => ({ ...s, setNumber: s.setNumber + 1 })),
          { exerciseId: PRESS_INCLINADO, setNumber: 4, weightKg: 32.5, reps: 6, isCompleted: true },
        ],
        USER,
      );
      const active = await repo.saveWorkout(workout(3, false), sets(PRESS_INCLINADO, 40, [5]), USER);
      await repo.saveWorkout(workout(4), sets(PRESS_INCLINADO, 50, [5]), OTHER_USER);

      const records = await repo.getRecordSets(PRESS_INCLINADO, USER);
      expect(records.map((s) => [s.weightKg, s.reps])).toEqual([
        [30, 8],
        [30, 7],
        [32.5, 6],
      ]);
      expect(records[0]).toMatchObject({ workoutLogId: first.id, startedAt: '2026-10-01T10:00:00.000Z' });

      expect(await repo.getRecordSets(PRESS_INCLINADO, USER, first.id)).toHaveLength(1);
      expect(active.finishedAt).toBeNull();
    });
  });

  describe('getBestLifts', () => {
    it('devuelve la serie de mayor 1RM estimado de cada ejercicio, solo de series efectivas', async () => {
      await repo.saveWorkout(
        workout(1),
        [
          ...sets(PRESS_INCLINADO, 30, [8, 10]), // 38 (30×8) y 40 (30×10)
          ...sets(PRESS_INCLINADO, 100, [5], { isWarmup: true }).map((s) => ({ ...s, setNumber: 3 })),
          { exerciseId: JALON, setNumber: 1, weightKg: 60, reps: 1, isCompleted: true },
          { exerciseId: JALON, setNumber: 2, weightKg: 50, reps: 6, isCompleted: true }, // 60 → empata con 60×1
        ],
        USER,
      );
      await repo.saveWorkout(workout(2), sets(PRESS_INCLINADO, 40, [3], { isCompleted: false }), USER); // sin completar
      await repo.saveWorkout(workout(3, false), sets(PRESS_INCLINADO, 90, [5]), USER); // sesión en curso
      await repo.saveWorkout(workout(4), sets(PRESS_INCLINADO, 90, [5]), OTHER_USER);
      await repo.saveWorkout(workout(5), sets(VUELOS, 0, [20]), USER); // sin peso

      const best = await repo.getBestLifts(USER);

      expect(best[PRESS_INCLINADO]).toEqual({ weightKg: 30, reps: 10, oneRepMaxKg: 40 });
      // 1 repetición cuenta como el peso tal cual; con igual 1RM gana el mayor peso.
      expect(best[JALON]).toEqual({ weightKg: 60, reps: 1, oneRepMaxKg: 60 });
      expect(best[VUELOS]).toBeUndefined();
      expect(Object.keys(best).sort()).toEqual([JALON, PRESS_INCLINADO].sort());
    });
  });

  describe('getTrainingStarts', () => {
    it('solo cuenta sesiones terminadas con alguna serie completada', async () => {
      await repo.saveWorkout(workout(1), sets(JALON, 50, [10]), USER);
      await repo.saveWorkout(workout(2), sets(JALON, 50, [10], { isCompleted: false }), USER);
      await repo.saveWorkout(workout(3, false), sets(JALON, 50, [10]), USER);
      await repo.saveWorkout(workout(4), sets(JALON, 50, [10]), OTHER_USER);

      expect(await repo.getTrainingStarts(USER)).toEqual(['2026-10-01T10:00:00.000Z']);
    });
  });

  describe('getWorkoutDetail', () => {
    it('devuelve la sesión finalizada con las series agrupadas por ejercicio', async () => {
      const saved = await repo.saveWorkout(
        workout(1),
        [...sets(PRESS_INCLINADO, 30, [8, 7]), ...sets(JALON, 50, [10])],
        USER,
      );

      const detail = await repo.getWorkoutDetail(saved.id, USER);
      expect(detail?.exercises.map((g) => [g.exercise.id, g.sets.length])).toEqual([
        [PRESS_INCLINADO, 2],
        [JALON, 1],
      ]);
      expect(await repo.getWorkoutDetail(saved.id, OTHER_USER)).toBeNull();
    });

    it('no devuelve sesiones en curso', async () => {
      const active = await repo.saveWorkout(workout(1, false), sets(JALON, 50, [10]), USER);
      expect(await repo.getWorkoutDetail(active.id, USER)).toBeNull();
    });
  });

  describe('getWorkoutLogs', () => {
    it('pagina las sesiones finalizadas con las series agrupadas por ejercicio', async () => {
      await repo.saveWorkout(workout(1), sets(PRESS_INCLINADO, 40, [8]), USER);
      await repo.saveWorkout(
        workout(2),
        [...sets(JALON, 50, [10, 10]), ...sets(PRESS_INCLINADO, 42.5, [6])],
        USER,
      );
      await repo.saveWorkout(workout(3, false), sets(PRESS_INCLINADO, 45, [6]), USER); // activa

      const firstPage = await repo.getWorkoutLogs(USER, 1, 0);
      const secondPage = await repo.getWorkoutLogs(USER, 1, 1);

      expect(firstPage).toHaveLength(1);
      expect(firstPage[0]?.startedAt).toBe('2026-10-02T10:00:00.000Z');
      expect(firstPage[0]?.exercises.map((g) => [g.exercise.name, g.sets.length])).toEqual([
        ['Jalón al pecho', 2],
        ['Press inclinado con mancuernas', 1],
      ]);
      expect(secondPage[0]?.startedAt).toBe('2026-10-01T10:00:00.000Z');
      expect(await repo.getWorkoutLogs(USER, 20, 2)).toEqual([]);
    });

    it('rechaza parámetros de paginación inválidos', async () => {
      await expect(repo.getWorkoutLogs(USER, 0)).rejects.toThrow(RangeError);
      await expect(repo.getWorkoutLogs(USER, 20, -1)).rejects.toThrow(RangeError);
    });
  });

  describe('getActiveWorkout', () => {
    it('devuelve la sesión en curso del usuario con sus series', async () => {
      await repo.saveWorkout(workout(1), sets(PRESS_INCLINADO, 40, [8]), USER); // finalizada
      await repo.saveWorkout(workout(2, false), sets(JALON, 50, [10]), OTHER_USER); // ajena
      const active = await repo.saveWorkout(workout(3, false), sets(PRESS_INCLINADO, 42.5, [6, 6]), USER);

      const found = await repo.getActiveWorkout(USER);
      expect(found?.id).toBe(active.id);
      expect(found?.sets).toHaveLength(2);

      await repo.softDeleteWorkout(active.id, USER);
      expect(await repo.getActiveWorkout(USER)).toBeNull();
    });
  });

  describe('softDeleteWorkout', () => {
    it('borra lógicamente la sesión y sus series en cascada', async () => {
      const saved = await repo.saveWorkout(workout(1), sets(PRESS_INCLINADO, 40, [8, 8, 8]), USER);

      expect(await repo.softDeleteWorkout(saved.id, OTHER_USER)).toBe(false);
      expect(await repo.softDeleteWorkout(saved.id, USER)).toBe(true);
      expect(await repo.softDeleteWorkout(saved.id, USER)).toBe(false);

      const rows = await db.getAllAsync<{ deleted_at: string | null; sync_status: string }>(
        `SELECT deleted_at, sync_status FROM workout_logs
         UNION ALL SELECT deleted_at, sync_status FROM set_logs`,
        {},
      );
      expect(rows).toHaveLength(4);
      expect(rows.every((r) => r.deleted_at !== null && r.sync_status === 'pending')).toBe(true);

      expect(await repo.getWorkoutById(saved.id, USER)).toBeNull();
      expect(await repo.getWorkoutLogs(USER)).toEqual([]);
      expect(await repo.getLastSessionForExercise(PRESS_INCLINADO, USER)).toBeNull();
    });
  });

  describe('softDeleteAllWorkouts', () => {
    it('borra todo el historial del usuario pero no la sesión en curso ni datos de otros', async () => {
      await repo.saveWorkout(workout(1), sets(PRESS_INCLINADO, 40, [8, 8]), USER);
      await repo.saveWorkout(workout(2), sets(PRESS_INCLINADO, 42.5, [6]), USER);
      const active = await repo.saveWorkout(workout(3, false), sets(PRESS_INCLINADO, 42.5, [7]), USER);
      await repo.saveWorkout(workout(4), sets(PRESS_INCLINADO, 30, [10]), OTHER_USER);

      expect(await repo.softDeleteAllWorkouts(USER)).toBe(2);

      expect(await repo.getWorkoutLogs(USER)).toEqual([]);
      expect(await repo.getLastSessionForExercise(PRESS_INCLINADO, USER)).toBeNull();
      expect((await repo.getActiveWorkout(USER))?.id).toBe(active.id);
      expect(await repo.getWorkoutLogs(OTHER_USER)).toHaveLength(1);

      const pending = await db.getAllAsync<{ n: number }>(
        `SELECT COUNT(*) AS n FROM set_logs WHERE deleted_at IS NOT NULL AND sync_status = 'pending'`,
        {},
      );
      expect(pending[0]?.n).toBe(3);
      expect(await repo.softDeleteAllWorkouts(USER)).toBe(0);
    });
  });
});
