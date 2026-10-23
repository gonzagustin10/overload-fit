import type { SplitDraft } from '../../../types/types';
import { createTestDatabase } from '../../testing/createTestDatabase';
import { ExerciseRepository } from '../ExerciseRepository';
import { RoutineRepository } from '../RoutineRepository';

// expo-crypto es nativo: en Node se reemplaza por node:crypto.
jest.mock('../../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const OTHER_USER = '22222222-2222-4222-8222-222222222222';

// IDs del catálogo base (src/db/seedExercises.ts)
const PRESS_INCLINADO = '00000000-0000-4000-8000-000000000002';
const JALON = '00000000-0000-4000-8000-000000000007';
const SENTADILLA = '00000000-0000-4000-8000-00000000001b';

const exerciseDraft = (exerciseId: string) => ({
  exerciseId,
  targetSets: 3,
  repRangeMin: 6,
  repRangeMax: 8,
  restSeconds: 120,
});

const upperLowerDraft = (): SplitDraft => ({
  name: 'Torso / Pierna',
  template: 'upper_lower_4',
  isActive: true,
  days: [
    { name: 'Torso A', exercises: [exerciseDraft(PRESS_INCLINADO), exerciseDraft(JALON)] },
    { name: 'Pierna A', exercises: [exerciseDraft(SENTADILLA)] },
  ],
});

type Db = ReturnType<typeof createTestDatabase>;

const syncStatuses = (db: Db, table: string) =>
  db.getAllAsync<{ sync_status: string; deleted_at: string | null }>(
    `SELECT sync_status, deleted_at FROM ${table}`,
    {},
  );

describe('ExerciseRepository', () => {
  let db: Db;
  let repo: ExerciseRepository;

  beforeEach(() => {
    db = createTestDatabase();
    repo = new ExerciseRepository(db);
  });

  it('devuelve el catálogo base completo', async () => {
    const all = await repo.getAll(USER);
    expect(all).toHaveLength(74);
    expect(all.every((e) => e.deletedAt === null)).toBe(true);
  });

  it('filtra por grupo muscular, opcionalmente incluyendo secundarios', async () => {
    const triceps = await repo.getByMuscleGroup('triceps', USER);
    expect(triceps.every((e) => e.muscleGroup === 'triceps')).toBe(true);

    const withSecondary = await repo.getByMuscleGroup('triceps', USER, { includeSecondary: true });
    expect(withSecondary.length).toBeGreaterThan(triceps.length);
    expect(withSecondary.map((e) => e.name)).toContain('Fondos en paralelas');
    // Los de grupo principal van primero.
    expect(withSecondary[0]?.muscleGroup).toBe('triceps');
  });

  it('crea un ejercicio custom pendiente de sync, visible solo para su dueño', async () => {
    const created = await repo.createCustom(
      { name: '  Remo Pendlay  ', muscleGroup: 'back', secondaryMuscleGroups: ['biceps', 'back', 'biceps'], equipment: 'barbell' },
      USER,
    );

    expect(created).toMatchObject({ name: 'Remo Pendlay', isCustom: true, userId: USER });
    expect(created.secondaryMuscleGroups).toEqual(['biceps']);

    const row = await db.getFirstAsync<{ sync_status: string }>(
      'SELECT sync_status FROM exercises WHERE id = $id',
      { $id: created.id },
    );
    expect(row?.sync_status).toBe('pending');

    expect((await repo.getAll(USER)).map((e) => e.id)).toContain(created.id);
    expect((await repo.getAll(OTHER_USER)).map((e) => e.id)).not.toContain(created.id);
  });

  it('rechaza nombres duplicados (sin distinguir mayúsculas)', async () => {
    await expect(
      repo.createCustom({ name: 'jalón al pecho', muscleGroup: 'back', equipment: 'cable' }, USER),
    ).rejects.toThrow('Ya existe');
  });
});

describe('RoutineRepository', () => {
  let db: Db;
  let repo: RoutineRepository;

  beforeEach(() => {
    db = createTestDatabase();
    repo = new RoutineRepository(db);
  });

  it('guarda una rutina completa y la devuelve con días y ejercicios en orden', async () => {
    const saved = await repo.save(upperLowerDraft(), USER);

    expect(saved).toMatchObject({ name: 'Torso / Pierna', daysPerWeek: 2, isActive: true });
    expect(saved.days.map((d) => d.name)).toEqual(['Torso A', 'Pierna A']);
    expect(saved.days[0]?.exercises.map((e) => e.exercise.name)).toEqual([
      'Press inclinado con mancuernas',
      'Jalón al pecho',
    ]);
    expect(saved.days[0]?.exercises[1]).toMatchObject({ position: 1, targetSets: 3, restSeconds: 120 });

    for (const table of ['split_configs', 'split_days', 'routine_exercises']) {
      expect((await syncStatuses(db, table)).every((r) => r.sync_status === 'pending')).toBe(true);
    }
  });

  it('getAll devuelve solo las rutinas del usuario, la activa primero', async () => {
    const first = await repo.save(upperLowerDraft(), USER);
    const second = await repo.save({ ...upperLowerDraft(), name: 'PPL' }, USER);
    await repo.save(upperLowerDraft(), OTHER_USER);

    const all = await repo.getAll(USER);
    expect(all.map((s) => s.id)).toEqual([second.id, first.id]);
    // Activar una rutina desactiva las demás.
    expect(all.map((s) => s.isActive)).toEqual([true, false]);
  });

  it('al editar: actualiza, reordena, agrega y borra lógicamente lo quitado', async () => {
    const saved = await repo.save(upperLowerDraft(), USER);
    const [torso, pierna] = saved.days;
    if (!torso || !pierna) throw new Error('faltan días');
    const [press, jalon] = torso.exercises;
    if (!press || !jalon) throw new Error('faltan ejercicios');

    const edited = await repo.save(
      {
        id: saved.id,
        name: 'Torso / Pierna v2',
        template: 'upper_lower_4',
        isActive: true,
        days: [
          {
            id: torso.id,
            name: 'Torso A',
            // Jalón pasa primero con otra config; el press se quita.
            exercises: [{ ...exerciseDraft(JALON), id: jalon.id, targetSets: 4 }],
          },
          // Pierna A se quita; se agrega un día nuevo.
          { name: 'Torso B', exercises: [exerciseDraft(PRESS_INCLINADO)] },
        ],
      },
      USER,
    );

    expect(edited.name).toBe('Torso / Pierna v2');
    expect(edited.days.map((d) => d.name)).toEqual(['Torso A', 'Torso B']);
    expect(edited.days[0]?.exercises).toHaveLength(1);
    expect(edited.days[0]?.exercises[0]).toMatchObject({ id: jalon.id, position: 0, targetSets: 4 });

    const removed = await db.getAllAsync<{ id: string }>(
      `SELECT id FROM routine_exercises WHERE deleted_at IS NOT NULL
       UNION ALL SELECT id FROM split_days WHERE deleted_at IS NOT NULL`,
      {},
    );
    // press + sentadilla (de Pierna A) + el día Pierna A
    expect(removed.map((r) => r.id).sort()).toEqual(
      [press.id, pierna.id, pierna.exercises[0]?.id].sort(),
    );
  });

  it('es atómico: si algo falla no queda nada guardado', async () => {
    const draft = upperLowerDraft();
    draft.days[1]?.exercises.push(exerciseDraft('no-existe')); // viola la FK

    await expect(repo.save(draft, USER)).rejects.toThrow();
    expect(await repo.getAll(USER)).toEqual([]);
    expect(await db.getAllAsync('SELECT id FROM split_days', {})).toEqual([]);
  });

  it('no permite tomar días de la rutina de otro usuario', async () => {
    const foreign = await repo.save(upperLowerDraft(), OTHER_USER);
    const foreignDayId = foreign.days[0]?.id;

    const draft = upperLowerDraft();
    draft.days[0] = { id: foreignDayId, name: 'Robado', exercises: [] };

    await expect(repo.save(draft, USER)).rejects.toThrow('no pertenece');
    expect((await repo.getById(foreign.id, OTHER_USER))?.days[0]?.name).toBe('Torso A');
  });

  it('valida la configuración antes de escribir', async () => {
    const draft = upperLowerDraft();
    draft.days[0]?.exercises.push({ ...exerciseDraft(JALON), repRangeMin: 10, repRangeMax: 8 });
    await expect(repo.save(draft, USER)).rejects.toThrow('máximo de repeticiones');
  });

  it('getDayById devuelve el día con sus ejercicios, solo para su dueño', async () => {
    const saved = await repo.save(upperLowerDraft(), USER);
    const dayId = saved.days[0]?.id ?? '';

    const day = await repo.getDayById(dayId, USER);
    expect(day?.name).toBe('Torso A');
    expect(day?.exercises.map((e) => e.exercise.name)).toEqual([
      'Press inclinado con mancuernas',
      'Jalón al pecho',
    ]);
    expect(await repo.getDayById(dayId, OTHER_USER)).toBeNull();

    await repo.softDelete(saved.id, USER);
    expect(await repo.getDayById(dayId, USER)).toBeNull();
  });

  it('setActive cambia la rutina activa', async () => {
    const first = await repo.save(upperLowerDraft(), USER);
    const second = await repo.save({ ...upperLowerDraft(), name: 'PPL' }, USER);

    expect(await repo.setActive(first.id, USER)).toBe(true);
    const all = await repo.getAll(USER);
    expect(all.find((s) => s.isActive)?.id).toBe(first.id);
    expect(all.filter((s) => s.isActive)).toHaveLength(1);

    expect(await repo.setActive(second.id, OTHER_USER)).toBe(false);
    expect(await repo.setActive('no-existe', USER)).toBe(false);
  });

  it('borra lógicamente la rutina en cascada y queda pendiente de sync', async () => {
    const saved = await repo.save(upperLowerDraft(), USER);

    expect(await repo.softDelete(saved.id, OTHER_USER)).toBe(false);
    expect(await repo.softDelete(saved.id, USER)).toBe(true);
    expect(await repo.softDelete(saved.id, USER)).toBe(false);

    expect(await repo.getAll(USER)).toEqual([]);
    for (const table of ['split_configs', 'split_days', 'routine_exercises']) {
      const rows = await syncStatuses(db, table);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.deleted_at !== null && r.sync_status === 'pending')).toBe(true);
    }
  });
});
