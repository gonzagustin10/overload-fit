import { LocalSyncDao } from '../../sync/LocalSyncDao';
import { createTestDatabase } from '../../testing/createTestDatabase';
import { BodyWeightRepository } from '../BodyWeightRepository';
import { ExerciseNoteRepository } from '../ExerciseNoteRepository';
import { ProfileRepository } from '../ProfileRepository';

// expo-crypto es nativo: en Node se reemplaza por node:crypto.
jest.mock('../../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const LOCAL = '33333333-3333-4333-8333-333333333333';

type Db = ReturnType<typeof createTestDatabase>;

describe('ProfileRepository', () => {
  let db: Db;
  let repo: ProfileRepository;

  beforeEach(() => {
    db = createTestDatabase();
    repo = new ProfileRepository(db);
  });

  it('no hay perfil hasta el primer cambio', async () => {
    expect(await repo.get(USER)).toBeNull();
  });

  it('crea el perfil con los defaults y aplica cambios parciales', async () => {
    await repo.update(USER, { sex: 'female', weightUnit: 'lb' });
    const updated = await repo.update(USER, { experience: 'beginner', injuries: ['knee', 'knee', 'back'] });

    expect(updated).toMatchObject({
      id: USER,
      userId: USER,
      sex: 'female',
      weightUnit: 'lb',
      experience: 'beginner',
      defaultRestSeconds: 90,
      rpeEnabled: false,
      injuries: ['knee', 'back'],
      onboardingCompletedAt: null,
    });
    expect(await repo.get(USER)).toMatchObject(updated);
    const [row] = await db.getAllAsync<{ sync_status: string }>('SELECT sync_status FROM user_profiles', {});
    expect(row?.sync_status).toBe('pending');
  });

  it('rechaza valores inválidos', async () => {
    await expect(repo.update(USER, { defaultRestSeconds: 601 })).rejects.toThrow('descanso');
    // @ts-expect-error valor fuera del enum
    await expect(repo.update(USER, { weightUnit: 'stone' })).rejects.toThrow('unidad');
    expect(await repo.get(USER)).toBeNull();
  });
});

describe('BodyWeightRepository', () => {
  let repo: BodyWeightRepository;

  beforeEach(() => {
    jest.useFakeTimers({ now: new Date(2026, 9, 23, 12) });
    repo = new BodyWeightRepository(createTestDatabase());
  });

  afterEach(() => jest.useRealTimers());

  it('lista un registro por día, del más reciente al más antiguo', async () => {
    await repo.log(USER, '2026-10-20', 80);
    await repo.log(USER, '2026-10-22', 79.5);
    await repo.log(USER, '2026-10-21', 79.8);

    expect((await repo.list(USER)).map((w) => [w.loggedOn, w.weightKg])).toEqual([
      ['2026-10-22', 79.5],
      ['2026-10-21', 79.8],
      ['2026-10-20', 80],
    ]);
    expect((await repo.list(USER, { since: '2026-10-21' })).map((w) => w.loggedOn)).toEqual(['2026-10-22', '2026-10-21']);
    expect((await repo.getLatest(USER))?.weightKg).toBe(79.5);
  });

  it('registrar el mismo día reemplaza el registro anterior', async () => {
    await repo.log(USER, '2026-10-22', 80);
    jest.advanceTimersByTime(1000);
    await repo.log(USER, '2026-10-22', 81);

    expect((await repo.list(USER)).map((w) => w.weightKg)).toEqual([81]);
  });

  it('si dos dispositivos registraron el mismo día, gana el último modificado', async () => {
    const db = createTestDatabase();
    repo = new BodyWeightRepository(db);
    const insert = (id: string, kg: number, updatedAt: string) =>
      db.runAsync(
        `INSERT INTO body_weight_logs (id, user_id, logged_on, weight_kg, created_at, updated_at, sync_status)
         VALUES ($id, $userId, '2026-10-22', $kg, $at, $at, 'synced')`,
        { $id: id, $userId: USER, $kg: kg, $at: updatedAt },
      );
    await insert('a', 80, '2026-10-22T10:00:00.000Z');
    await insert('b', 82, '2026-10-22T11:00:00.000Z');

    expect((await repo.list(USER)).map((w) => w.weightKg)).toEqual([82]);
  });

  it('no acepta fechas futuras ni pesos fuera de rango', async () => {
    await expect(repo.log(USER, '2026-10-24', 80)).rejects.toThrow('futura');
    await expect(repo.log(USER, '2026-10-22', 5)).rejects.toThrow('entre');
    await expect(repo.log(USER, '22/10/2026', 80)).rejects.toThrow('Fecha inválida');
  });

  it('borra todos los registros del día', async () => {
    await repo.log(USER, '2026-10-22', 80);
    await repo.deleteDay(USER, '2026-10-22');
    expect(await repo.list(USER)).toEqual([]);
  });
});

describe('LocalSyncDao.reassignOwner con perfil y peso', () => {
  let db: Db;
  let profiles: ProfileRepository;
  let weights: BodyWeightRepository;
  let dao: LocalSyncDao;

  beforeEach(() => {
    db = createTestDatabase();
    profiles = new ProfileRepository(db);
    weights = new BodyWeightRepository(db);
    dao = new LocalSyncDao(db);
  });

  it('pasa el perfil local y los registros de peso a la cuenta', async () => {
    await profiles.update(LOCAL, { sex: 'male', weightUnit: 'lb' });
    await weights.log(LOCAL, '2026-10-01', 80);

    await dao.reassignOwner(LOCAL, USER, { deactivateSplits: false });

    expect(await profiles.get(LOCAL)).toBeNull();
    expect(await profiles.get(USER)).toMatchObject({ id: USER, userId: USER, sex: 'male', weightUnit: 'lb' });
    expect(await weights.list(USER)).toHaveLength(1);
    expect(await weights.list(LOCAL)).toEqual([]);
  });

  it('si la cuenta ya tiene perfil, descarta el local', async () => {
    await profiles.update(LOCAL, { sex: 'male' });

    await dao.reassignOwner(LOCAL, USER, { deactivateSplits: false, keepRemoteProfile: true });

    expect(await profiles.get(LOCAL)).toBeNull();
    expect(await profiles.get(USER)).toBeNull();
  });

  it('si el perfil de la cuenta ya está en el teléfono, conserva ese', async () => {
    await profiles.update(USER, { sex: 'female' });
    await profiles.update(LOCAL, { sex: 'male' });

    await dao.reassignOwner(LOCAL, USER, { deactivateSplits: false });

    expect((await profiles.get(USER))?.sex).toBe('female');
    expect(await profiles.get(LOCAL)).toBeNull();
  });
});

describe('ExerciseNoteRepository', () => {
  const PRESS = '00000000-0000-4000-8000-000000000001';
  let db: Db;
  let notes: ExerciseNoteRepository;

  beforeEach(() => {
    db = createTestDatabase();
    notes = new ExerciseNoteRepository(db);
  });

  it('guarda, edita y borra la nota de un ejercicio', async () => {
    const created = await notes.save(USER, PRESS, '  Asiento en 4  ');
    expect(created?.note).toBe('Asiento en 4');

    const edited = await notes.save(USER, PRESS, 'Asiento en 5');
    expect(edited?.id).toBe(created?.id);
    expect((await notes.get(USER, PRESS))?.note).toBe('Asiento en 5');
    expect(Object.keys(await notes.getAll(USER))).toEqual([PRESS]);

    expect(await notes.save(USER, PRESS, '   ')).toBeNull();
    expect(await notes.get(USER, PRESS)).toBeNull();
  });

  it('con notas de dos dispositivos, gana la última y al guardar queda una sola', async () => {
    const insert = (id: string, note: string, at: string) =>
      db.runAsync(
        `INSERT INTO exercise_notes (id, user_id, exercise_id, note, created_at, updated_at, sync_status)
         VALUES ($id, $userId, $exerciseId, $note, $at, $at, 'synced')`,
        { $id: id, $userId: USER, $exerciseId: PRESS, $note: note, $at: at },
      );
    await insert('a', 'vieja', '2026-10-01T10:00:00.000Z');
    await insert('b', 'nueva', '2026-10-02T10:00:00.000Z');
    expect((await notes.get(USER, PRESS))?.note).toBe('nueva');

    await notes.save(USER, PRESS, 'editada');
    const alive = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM exercise_notes WHERE deleted_at IS NULL',
      {},
    );
    expect(alive).toEqual([{ id: 'b' }]);
  });

  it('rechaza notas demasiado largas', async () => {
    await expect(notes.save(USER, PRESS, 'x'.repeat(501))).rejects.toThrow('500');
  });
});
