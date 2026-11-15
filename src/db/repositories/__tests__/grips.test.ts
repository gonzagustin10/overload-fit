import type { NewSetLogDraft, NewWorkoutDraft, RoutineExerciseDraft } from '../../../types/types';
import { createTestDatabase } from '../../testing/createTestDatabase';
import { RoutineRepository } from '../RoutineRepository';
import { WorkoutRepository } from '../WorkoutRepository';

// expo-crypto es nativo: en Node se reemplaza por node:crypto.
jest.mock('../../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const JALON = '00000000-0000-4000-8000-000000000007';
const PRESS_BANCA = '00000000-0000-4000-8000-000000000001';

const SUPINO_ANCHO = { grip: 'supinated', gripWidth: 'wide' } as const;
const PRONO_MEDIO = { grip: 'pronated', gripWidth: 'medium' } as const;
const NONE = { grip: null, gripWidth: null } as const;

type Db = ReturnType<typeof createTestDatabase>;

const workout = (day: number): NewWorkoutDraft => ({
  splitDayId: null,
  splitDayName: 'Torso A',
  startedAt: `2026-10-0${day}T10:00:00.000Z`,
  finishedAt: `2026-10-0${day}T11:00:00.000Z`,
});

const jalonSets = (weightKg: number, reps: readonly number[], extra: Partial<NewSetLogDraft> = {}): NewSetLogDraft[] =>
  reps.map((r, i) => ({ exerciseId: JALON, setNumber: i + 1, weightKg, reps: r, isCompleted: true, ...extra }));

describe('migración de agarre', () => {
  it('agrega las columnas a rutinas y series, sin agarre en lo existente', async () => {
    const db: Db = createTestDatabase();
    const columns = async (table: string) =>
      (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`, {})).map((c) => c.name);
    expect(await columns('routine_exercises')).toEqual(expect.arrayContaining(['grip', 'grip_width']));
    expect(await columns('set_logs')).toEqual(expect.arrayContaining(['grip', 'grip_width']));
  });

  it('la base rechaza agarres desconocidos', async () => {
    const db: Db = createTestDatabase();
    const repo = new WorkoutRepository(db);
    const saved = await repo.saveWorkout(workout(1), jalonSets(50, [8]), USER);
    await expect(
      db.runAsync(`UPDATE set_logs SET grip = 'hook' WHERE id = $id`, { $id: saved.sets[0]?.id ?? '' }),
    ).rejects.toThrow();
  });
});

describe('RoutineRepository: agarre planificado', () => {
  let routines: RoutineRepository;
  const draft = (exercise: Partial<RoutineExerciseDraft>) => ({
    name: 'Torso',
    template: 'custom' as const,
    isActive: true,
    days: [
      {
        name: 'Día A',
        exercises: [{ exerciseId: JALON, targetSets: 3, repRangeMin: 8, repRangeMax: 12, restSeconds: 90, ...exercise }],
      },
    ],
  });

  beforeEach(() => {
    routines = new RoutineRepository(createTestDatabase());
  });

  it('guarda y devuelve el agarre de un ejercicio', async () => {
    const saved = await routines.save(draft(SUPINO_ANCHO), USER);
    expect(saved.days[0]?.exercises[0]).toMatchObject(SUPINO_ANCHO);
  });

  it('sin agarre queda en null', async () => {
    const saved = await routines.save(draft({}), USER);
    expect(saved.days[0]?.exercises[0]).toMatchObject(NONE);
  });

  it('editar la rutina puede cambiar o quitar el agarre', async () => {
    const created = await routines.save(draft(SUPINO_ANCHO), USER);
    const exercise = created.days[0]?.exercises[0];
    const updated = await routines.save(
      {
        id: created.id,
        name: created.name,
        template: created.template,
        isActive: true,
        days: [
          {
            id: created.days[0]?.id,
            name: 'Día A',
            exercises: [{ id: exercise?.id, exerciseId: JALON, targetSets: 3, repRangeMin: 8, repRangeMax: 12, restSeconds: 90, ...PRONO_MEDIO }],
          },
        ],
      },
      USER,
    );
    expect(updated.days[0]?.exercises[0]).toMatchObject(PRONO_MEDIO);
  });

  it('rechaza un agarre inválido antes de tocar la base', async () => {
    await expect(routines.save(draft({ grip: 'hook' as never }), USER)).rejects.toThrow('Agarre inválido');
    await expect(routines.save(draft({ gripWidth: 'huge' as never }), USER)).rejects.toThrow('Ancho de agarre inválido');
    expect(await routines.getAll(USER)).toEqual([]);
  });
});

describe('WorkoutRepository: agarre por serie', () => {
  let repo: WorkoutRepository;

  beforeEach(() => {
    repo = new WorkoutRepository(createTestDatabase());
  });

  it('guarda el agarre de cada serie y lo devuelve', async () => {
    const saved = await repo.saveWorkout(
      workout(1),
      [...jalonSets(50, [8], SUPINO_ANCHO), { exerciseId: JALON, setNumber: 2, weightKg: 60, reps: 6, isCompleted: true, ...PRONO_MEDIO }],
      USER,
    );
    expect(saved.sets.map((s) => [s.grip, s.gripWidth])).toEqual([
      ['supinated', 'wide'],
      ['pronated', 'medium'],
    ]);
  });

  it('actualizar una serie puede cambiar su agarre', async () => {
    const first = await repo.saveWorkout(workout(1), jalonSets(50, [8], SUPINO_ANCHO), USER);
    const set = first.sets[0];
    const second = await repo.saveWorkout(
      { ...workout(1), id: first.id },
      [{ id: set?.id, exerciseId: JALON, setNumber: 1, weightKg: 50, reps: 8, isCompleted: true, ...NONE }],
      USER,
    );
    expect(second.sets[0]).toMatchObject(NONE);
  });

  it('rechaza un agarre inválido', async () => {
    await expect(repo.saveWorkout(workout(1), jalonSets(50, [8], { grip: 'hook' as never }), USER)).rejects.toThrow('Agarre inválido');
    await expect(repo.saveWorkout(workout(1), jalonSets(50, [8], { gripWidth: 'huge' as never }), USER)).rejects.toThrow(
      'Ancho de agarre inválido',
    );
  });

  describe('getLastSessionForExercise', () => {
    beforeEach(async () => {
      await repo.saveWorkout(workout(1), jalonSets(60, [8, 8], PRONO_MEDIO), USER);
      await repo.saveWorkout(workout(2), jalonSets(40, [10, 10], SUPINO_ANCHO), USER);
      await repo.saveWorkout(workout(3), jalonSets(30, [12], NONE), USER);
    });

    it('sin filtro devuelve la más reciente, de cualquier agarre', async () => {
      const last = await repo.getLastSessionForExercise(JALON, USER);
      expect(last?.sets.map((s) => s.weightKg)).toEqual([30]);
    });

    it('con agarre devuelve la última sesión de ESE agarre, no la más reciente', async () => {
      const prono = await repo.getLastSessionForExercise(JALON, USER, null, PRONO_MEDIO);
      expect(prono?.workoutLog.startedAt).toBe('2026-10-01T10:00:00.000Z');
      expect(prono?.sets.map((s) => s.weightKg)).toEqual([60, 60]);

      const supino = await repo.getLastSessionForExercise(JALON, USER, null, SUPINO_ANCHO);
      expect(supino?.sets.map((s) => s.weightKg)).toEqual([40, 40]);
    });

    it('"sin agarre" solo encuentra series sin agarre registrado', async () => {
      const none = await repo.getLastSessionForExercise(JALON, USER, null, NONE);
      expect(none?.sets.map((s) => s.weightKg)).toEqual([30]);
    });

    it('un agarre sin historial devuelve null', async () => {
      expect(await repo.getLastSessionForExercise(JALON, USER, null, { grip: 'neutral', gripWidth: null })).toBeNull();
    });

    it('respeta `before` junto con el agarre', async () => {
      const before = await repo.getLastSessionForExercise(JALON, USER, '2026-10-02T10:00:00.000Z', PRONO_MEDIO);
      expect(before?.sets.map((s) => s.weightKg)).toEqual([60, 60]);
      expect(await repo.getLastSessionForExercise(JALON, USER, '2026-10-01T10:00:00.000Z', PRONO_MEDIO)).toBeNull();
    });

    it('en una sesión con dos agarres devuelve solo las series del agarre pedido', async () => {
      await repo.saveWorkout(
        workout(4),
        [
          ...jalonSets(45, [9], SUPINO_ANCHO),
          { exerciseId: JALON, setNumber: 2, weightKg: 70, reps: 5, isCompleted: true, ...PRONO_MEDIO },
        ],
        USER,
      );
      const supino = await repo.getLastSessionForExercise(JALON, USER, null, SUPINO_ANCHO);
      expect(supino?.sets.map((s) => [s.weightKg, s.grip])).toEqual([[45, 'supinated']]);
    });
  });

  it('getRecordSets incluye el agarre de cada serie para poder separarlas', async () => {
    await repo.saveWorkout(workout(1), jalonSets(60, [8], PRONO_MEDIO), USER);
    await repo.saveWorkout(workout(2), jalonSets(30, [12], NONE), USER);
    const sets = await repo.getRecordSets(JALON, USER);
    expect(sets.map((s) => [s.weightKg, s.grip ?? null, s.gripWidth ?? null])).toEqual([
      [60, 'pronated', 'medium'],
      [30, null, null],
    ]);
  });

  it('el historial del ejercicio trae todas las series con su agarre', async () => {
    await repo.saveWorkout(workout(1), jalonSets(60, [8], PRONO_MEDIO), USER);
    await repo.saveWorkout(workout(2), jalonSets(40, [10], SUPINO_ANCHO), USER);
    const history = await repo.getHistoryByExercise(JALON, USER);
    expect(history.map((h) => h.sets[0]?.grip)).toEqual(['supinated', 'pronated']);
  });

  it('un ejercicio sin agarre sigue funcionando como siempre', async () => {
    await repo.saveWorkout(workout(1), [{ exerciseId: PRESS_BANCA, setNumber: 1, weightKg: 80, reps: 5, isCompleted: true }], USER);
    const last = await repo.getLastSessionForExercise(PRESS_BANCA, USER, null, NONE);
    expect(last?.sets[0]).toMatchObject({ weightKg: 80, ...NONE });
  });
});
