import { BodyWeightRepository } from '../../db/repositories/BodyWeightRepository';
import { ProfileRepository } from '../../db/repositories/ProfileRepository';
import { RoutineRepository } from '../../db/repositories/RoutineRepository';
import { WorkoutRepository } from '../../db/repositories/WorkoutRepository';
import { LocalSyncDao } from '../../db/sync/LocalSyncDao';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import type { SplitDraft } from '../../types/types';
import { createSyncService, type SyncService } from '../syncService';
import { FakeRemoteStore } from '../testing/FakeRemoteStore';

jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';
const PRESS = '00000000-0000-4000-8000-000000000002';
const JALON = '00000000-0000-4000-8000-000000000007';

type Db = ReturnType<typeof createTestDatabase>;

/** Un "teléfono": su propia SQLite, repositorios y servicio de sync contra el mismo remoto. */
function createDevice(remote: FakeRemoteStore) {
  const db = createTestDatabase();
  const dao = new LocalSyncDao(db);
  return {
    db,
    dao,
    routines: new RoutineRepository(db),
    workouts: new WorkoutRepository(db),
    sync: createSyncService({ getDao: async () => dao, remote }) as SyncService,
  };
}

const routineDraft = (name = 'Torso / Pierna'): SplitDraft => ({
  name,
  template: 'upper_lower_4',
  isActive: true,
  days: [
    { name: 'Torso A', exercises: [{ exerciseId: PRESS, targetSets: 3, repRangeMin: 6, repRangeMax: 8, restSeconds: 120 }] },
    { name: 'Pierna A', exercises: [] },
  ],
});

const statuses = (db: Db, table: string) =>
  db.getAllAsync<{ id: string; sync_status: string }>(`SELECT id, sync_status FROM ${table}`, {});

const pendingCount = async (db: Db) => {
  const tables = ['exercises', 'split_configs', 'split_days', 'routine_exercises', 'workout_logs', 'set_logs'];
  let total = 0;
  for (const t of tables) total += (await statuses(db, t)).filter((r) => r.sync_status === 'pending').length;
  return total;
};

let remote: FakeRemoteStore;

beforeEach(() => {
  remote = new FakeRemoteStore();
});

describe('pushLocalChanges', () => {
  it('sube solo lo pendiente del usuario, padres antes que hijos, y lo marca synced', async () => {
    const phone = createDevice(remote);
    const split = await phone.routines.save(routineDraft(), USER);
    await phone.routines.save(routineDraft('De otra cuenta'), OTHER_USER);

    const pushed = await phone.sync.pushLocalChanges(USER);

    expect(pushed).toEqual({ split_configs: 1, split_days: 2, routine_exercises: 1 });
    expect(remote.upsertCalls.map((c) => c.table)).toEqual(['split_configs', 'split_days', 'routine_exercises']);
    // El catálogo base y los datos de la otra cuenta no se suben.
    expect(remote.rows('exercises')).toEqual([]);
    expect(remote.rows('split_configs').map((r) => r.id)).toEqual([split.id]);

    const mine = (await statuses(phone.db, 'split_configs')).find((r) => r.id === split.id);
    expect(mine?.sync_status).toBe('synced');
    // Lo de la otra cuenta sigue pendiente (se sube cuando esa cuenta inicie sesión).
    expect((await statuses(phone.db, 'split_configs')).filter((r) => r.sync_status === 'pending')).toHaveLength(1);
  });

  it('convierte tipos de SQLite a Postgres (booleanos y arrays)', async () => {
    const phone = createDevice(remote);
    await phone.db.runAsync(
      `INSERT INTO exercises (id, user_id, name, muscle_group, secondary_muscle_groups, equipment, is_custom)
       VALUES ('custom-1', $userId, 'Remo en T', 'back', '["biceps"]', 'barbell', 1)`,
      { $userId: USER },
    );
    const workout = await phone.workouts.saveWorkout(
      { splitDayId: null, splitDayName: 'Libre', startedAt: '2026-10-11T10:00:00.000Z', finishedAt: null },
      [{ exerciseId: 'custom-1', setNumber: 1, weightKg: 42.5, reps: 8, isCompleted: true, isWarmup: false }],
      USER,
    );

    await phone.sync.pushLocalChanges(USER);

    expect(remote.get('exercises', 'custom-1')).toMatchObject({ is_custom: true, secondary_muscle_groups: ['biceps'] });
    expect(remote.get('set_logs', workout.sets[0]?.id ?? '')).toMatchObject({
      weight_kg: 42.5,
      is_completed: true,
      is_warmup: false,
    });
    expect(remote.get('set_logs', workout.sets[0]?.id ?? '')).not.toHaveProperty('sync_status');
  });

  it('una fila editada mientras se subía queda pendiente para el próximo push', async () => {
    const phone = createDevice(remote);
    const split = await phone.routines.save(routineDraft(), USER);

    // El "servidor" tarda: mientras tanto el usuario renombra la rutina.
    const originalUpsert = remote.upsert.bind(remote);
    jest.spyOn(remote, 'upsert').mockImplementationOnce(async (table, rows) => {
      await phone.db.runAsync(
        `UPDATE split_configs SET name = 'Renombrada', updated_at = '2099-01-01T00:00:00.000Z', sync_status = 'pending'
         WHERE id = $id`,
        { $id: split.id },
      );
      await originalUpsert(table, rows);
    });

    await phone.sync.pushLocalChanges(USER);
    expect((await statuses(phone.db, 'split_configs'))[0]?.sync_status).toBe('pending');

    await phone.sync.pushLocalChanges(USER);
    expect(remote.get('split_configs', split.id)?.name).toBe('Renombrada');
    expect((await statuses(phone.db, 'split_configs'))[0]?.sync_status).toBe('synced');
  });

  it('un entrenamiento iniciado mientras sincroniza no sube sus series antes que la sesión (RLS)', async () => {
    const phone = createDevice(remote);
    const workout = (startedAt: string) =>
      phone.workouts.saveWorkout(
        { splitDayId: null, splitDayName: 'Pierna A', startedAt, finishedAt: null },
        [{ exerciseId: PRESS, setNumber: 1, weightKg: 40, reps: 8, isCompleted: false }],
        USER,
      );
    const first = await workout('2026-10-16T13:00:00.000Z');

    // Caso real (16/10): mientras se subían las sesiones, el usuario inició otra. Sus series
    // ya estaban pendientes al llegar a set_logs, pero la sesión todavía no estaba en el servidor.
    let second: Awaited<ReturnType<typeof workout>> | undefined;
    const originalUpsert = remote.upsert.bind(remote);
    jest.spyOn(remote, 'upsert').mockImplementationOnce(async (table, rows) => {
      await originalUpsert(table, rows);
      second = await workout('2026-10-16T13:20:42.000Z');
    });

    await expect(phone.sync.pushLocalChanges(USER)).resolves.toEqual({ workout_logs: 1, set_logs: 1 });
    expect(remote.get('set_logs', first.sets[0]?.id ?? '')).toBeDefined();
    expect(remote.get('set_logs', second?.sets[0]?.id ?? '')).toBeUndefined();

    // La próxima corrida sube la sesión nueva y después sus series.
    await expect(phone.sync.pushLocalChanges(USER)).resolves.toEqual({ workout_logs: 1, set_logs: 1 });
    expect(await pendingCount(phone.db)).toBe(0);
  });

  it('si el servidor falla, nada se marca como synced', async () => {
    const phone = createDevice(remote);
    await phone.routines.save(routineDraft(), USER);
    remote.failOn = 'split_days';

    await expect(phone.sync.pushLocalChanges(USER)).rejects.toThrow('falla simulada');
    expect((await statuses(phone.db, 'split_configs'))[0]?.sync_status).toBe('synced'); // lote anterior ya confirmado
    expect((await statuses(phone.db, 'split_days')).every((r) => r.sync_status === 'pending')).toBe(true);
  });
});

describe('pullRemoteChanges', () => {
  it('baja los cambios de otro dispositivo respetando FKs y avanza el cursor', async () => {
    const phoneA = createDevice(remote);
    const phoneB = createDevice(remote);
    const split = await phoneA.routines.save(routineDraft(), USER);
    await phoneA.sync.syncNow(USER);

    const pulled = await phoneB.sync.pullRemoteChanges(USER);

    expect(pulled).toEqual({ split_configs: 1, split_days: 2, routine_exercises: 1 });
    const onB = await phoneB.routines.getAll(USER);
    expect(onB.map((s) => s.id)).toEqual([split.id]);
    expect(onB[0]?.days[0]?.exercises[0]?.exercise.name).toBe('Press inclinado con mancuernas');
    // Lo bajado queda synced (no se re-sube) y con timestamps normalizados.
    expect(await pendingCount(phoneB.db)).toBe(0);
    expect(onB[0]?.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/);
    expect(await phoneB.dao.getCursor(`${USER}:split_configs`)).toMatch(/Z$/);
  });

  it('no pisa cambios locales pendientes (se suben después y ganan)', async () => {
    const phoneA = createDevice(remote);
    const phoneB = createDevice(remote);
    const split = await phoneA.routines.save(routineDraft('Original'), USER);
    await phoneA.sync.syncNow(USER);
    await phoneB.sync.syncNow(USER);

    // B renombra offline; A renombra y sincroniza.
    const onB = await phoneB.routines.getById(split.id, USER);
    if (!onB) throw new Error('falta la rutina en B');
    await phoneB.routines.save({ ...routineDraft('Desde B'), id: split.id, days: onB.days.map((d) => ({ id: d.id, name: d.name, exercises: d.exercises.map((e) => ({ ...e })) })) }, USER);
    await phoneA.db.runAsync(
      `UPDATE split_configs SET name = 'Desde A', updated_at = $now, sync_status = 'pending' WHERE id = $id`,
      { $id: split.id, $now: new Date().toISOString() },
    );
    await phoneA.sync.syncNow(USER);

    await phoneB.sync.pullRemoteChanges(USER);
    expect((await phoneB.routines.getById(split.id, USER))?.name).toBe('Desde B');

    await phoneB.sync.syncNow(USER);
    await phoneA.sync.syncNow(USER);
    expect((await phoneA.routines.getById(split.id, USER))?.name).toBe('Desde B');
  });

  it('propaga borrados lógicos', async () => {
    const phoneA = createDevice(remote);
    const phoneB = createDevice(remote);
    const split = await phoneA.routines.save(routineDraft(), USER);
    await phoneA.sync.syncNow(USER);
    await phoneB.sync.syncNow(USER);
    expect(await phoneB.routines.getAll(USER)).toHaveLength(1);

    await phoneA.routines.softDelete(split.id, USER);
    await phoneA.sync.syncNow(USER);
    await phoneB.sync.syncNow(USER);

    expect(await phoneB.routines.getAll(USER)).toEqual([]);
  });

  it('un segundo pull sin cambios nuevos no modifica nada', async () => {
    const phoneA = createDevice(remote);
    const phoneB = createDevice(remote);
    await phoneA.routines.save(routineDraft(), USER);
    await phoneA.sync.syncNow(USER);
    await phoneB.sync.pullRemoteChanges(USER);

    const before = await phoneB.db.getAllAsync('SELECT * FROM split_configs', {});
    await phoneB.sync.pullRemoteChanges(USER);
    expect(await phoneB.db.getAllAsync('SELECT * FROM split_configs', {})).toEqual(before);
  });
});

describe('syncNow', () => {
  it('sincroniza un entrenamiento completo entre dos dispositivos', async () => {
    const phoneA = createDevice(remote);
    const phoneB = createDevice(remote);
    const split = await phoneA.routines.save(routineDraft(), USER);
    const day = split.days[0];
    await phoneA.workouts.saveWorkout(
      { splitDayId: day?.id ?? null, splitDayName: 'Torso A', startedAt: '2026-10-11T10:00:00.000Z', finishedAt: '2026-10-11T11:00:00.000Z' },
      [
        { exerciseId: PRESS, routineExerciseId: day?.exercises[0]?.id, setNumber: 1, weightKg: 40, reps: 8, isCompleted: true },
        { exerciseId: JALON, setNumber: 1, weightKg: 50, reps: 10, isCompleted: true },
      ],
      USER,
    );

    const resultA = await phoneA.sync.syncNow(USER);
    expect(resultA.pushed).toMatchObject({ workout_logs: 1, set_logs: 2 });
    expect(await pendingCount(phoneA.db)).toBe(0);

    await phoneB.sync.syncNow(USER);
    const last = await phoneB.workouts.getLastSessionForExercise(PRESS, USER);
    expect(last?.sets.map((s) => [s.weightKg, s.reps])).toEqual([[40, 8]]);
  });

  it('no corre dos sincronizaciones en paralelo', async () => {
    const phone = createDevice(remote);
    await phone.routines.save(routineDraft(), USER);
    const spy = jest.spyOn(phone.dao, 'getPendingRows');

    const [first, second] = [phone.sync.syncNow(USER), phone.sync.syncNow(USER)];
    expect(first).toBe(second);
    await first;
    expect(spy.mock.calls.filter(([table]) => table === 'split_configs')).toHaveLength(1);
  });
});

describe('LocalSyncDao.reassignOwner (migración perfil local → cuenta)', () => {
  const LOCAL = '33333333-3333-4333-8333-333333333333';

  it('pasa los datos del perfil local a la cuenta y los deja pendientes', async () => {
    const phone = createDevice(remote);
    const split = await phone.routines.save(routineDraft(), LOCAL);
    await phone.workouts.saveWorkout(
      { splitDayId: null, splitDayName: 'Torso A', startedAt: '2026-10-11T10:00:00.000Z', finishedAt: '2026-10-11T11:00:00.000Z' },
      [{ exerciseId: PRESS, setNumber: 1, weightKg: 40, reps: 8, isCompleted: true }],
      LOCAL,
    );
    await phone.routines.save(routineDraft('Ajena'), OTHER_USER);
    // Simula que ya se había marcado todo como sincronizado (no debería pasar, pero cubre el caso).
    for (const t of ['split_configs', 'split_days', 'routine_exercises', 'workout_logs', 'set_logs']) {
      await phone.db.runAsync(`UPDATE ${t} SET sync_status = 'synced'`, {});
    }

    await phone.dao.reassignOwner(LOCAL, USER, { deactivateSplits: false });

    expect((await phone.routines.getAll(USER)).map((s) => s.id)).toEqual([split.id]);
    expect(await phone.routines.getAll(LOCAL)).toEqual([]);
    expect(await phone.workouts.getWorkoutLogs(USER)).toHaveLength(1);
    expect((await phone.routines.getAll(OTHER_USER))[0]?.name).toBe('Ajena');

    const pushed = await phone.sync.pushLocalChanges(USER);
    expect(pushed).toEqual({ split_configs: 1, split_days: 2, routine_exercises: 1, workout_logs: 1, set_logs: 1 });
  });

  it('desactiva las rutinas migradas si la cuenta ya tiene una activa', async () => {
    const phone = createDevice(remote);
    await phone.routines.save(routineDraft(), LOCAL);

    await phone.dao.reassignOwner(LOCAL, USER, { deactivateSplits: true });

    expect((await phone.routines.getAll(USER))[0]?.isActive).toBe(false);
  });
});

describe('perfil y peso corporal', () => {
  it('viajan entre dispositivos con sus tipos (booleanos, arrays y fechas)', async () => {
    const phone = createDevice(remote);
    const tablet = createDevice(remote);
    const phoneProfiles = new ProfileRepository(phone.db);
    await phoneProfiles.update(USER, { weightUnit: 'lb', rpeEnabled: true, injuries: ['knee', 'wrist'] });
    await new BodyWeightRepository(phone.db).log(USER, '2026-10-01', 80.5);

    expect(await phone.sync.pushLocalChanges(USER)).toEqual({ user_profiles: 1, body_weight_logs: 1 });
    expect(remote.rows('user_profiles')[0]).toMatchObject({ rpe_enabled: true, injuries: ['knee', 'wrist'] });

    await tablet.sync.pullRemoteChanges(USER);
    expect(await new ProfileRepository(tablet.db).get(USER)).toMatchObject({
      weightUnit: 'lb',
      rpeEnabled: true,
      injuries: ['knee', 'wrist'],
    });
    expect((await new BodyWeightRepository(tablet.db).list(USER)).map((w) => [w.loggedOn, w.weightKg])).toEqual([
      ['2026-10-01', 80.5],
    ]);
  });
});
