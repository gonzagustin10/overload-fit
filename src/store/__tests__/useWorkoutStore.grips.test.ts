import { getRepositories, type Repositories } from '../../db/repositories';
import { createRepositories } from '../../db/repositories/createRepositories';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import type { GripSelection, NewSetLogDraft } from '../../types/types';
import { useAuthStore } from '../useAuthStore';
import { useWorkoutStore, type ActiveWorkout } from '../useWorkoutStore';

jest.mock('../../db/repositories', () => ({ getRepositories: jest.fn() }));
jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const JALON = '00000000-0000-4000-8000-000000000007';
const VUELOS = '00000000-0000-4000-8000-00000000000f';
const EXTENSION_CUADRICEPS = '00000000-0000-4000-8000-00000000001e'; // no admite agarre

const SUPINO_ANCHO: GripSelection = { grip: 'supinated', gripWidth: 'wide' };
const PRONO_MEDIO: GripSelection = { grip: 'pronated', gripWidth: 'medium' };
const NONE: GripSelection = { grip: null, gripWidth: null };

const NOW = new Date('2026-10-11T10:00:00.000Z');

let repos: Repositories;
let dayId: string;

const store = () => useWorkoutStore.getState();

function requireWorkout(): ActiveWorkout {
  const workout = store().activeWorkout;
  if (!workout) throw new Error('no hay sesión activa');
  return workout;
}

const jalon = () => {
  const exercise = requireWorkout().exercises.find((e) => e.exercise.id === JALON);
  if (!exercise) throw new Error('falta el jalón');
  return exercise;
};

const history = (day: number, weightKg: number, reps: readonly number[], grip: GripSelection): Promise<unknown> => {
  const sets: NewSetLogDraft[] = reps.map((r, i) => ({
    exerciseId: JALON,
    setNumber: i + 1,
    weightKg,
    reps: r,
    isCompleted: true,
    ...grip,
  }));
  return repos.workouts.saveWorkout(
    {
      splitDayId: dayId,
      splitDayName: 'Torso A',
      startedAt: `2026-10-0${day}T10:00:00.000Z`,
      finishedAt: `2026-10-0${day}T11:00:00.000Z`,
    },
    sets,
    USER,
  );
};

/** Rutina de un día con el jalón al pecho (rango 8-12) y el agarre planificado indicado. */
async function createRoutine(grip: GripSelection): Promise<void> {
  const routine = await repos.routines.save(
    {
      name: 'Torso',
      template: 'custom',
      isActive: true,
      days: [
        {
          name: 'Torso A',
          exercises: [
            { exerciseId: JALON, targetSets: 3, repRangeMin: 8, repRangeMax: 12, restSeconds: 90, ...grip },
            { exerciseId: VUELOS, targetSets: 2, repRangeMin: 12, repRangeMax: 15, restSeconds: 60 },
          ],
        },
      ],
    },
    USER,
  );
  dayId = routine.days[0]?.id ?? '';
}

beforeEach(() => {
  jest.useFakeTimers({ now: NOW });
  repos = createRepositories(createTestDatabase());
  jest.mocked(getRepositories).mockResolvedValue(repos);
  useAuthStore.setState({ user: { id: USER, email: null, displayName: null, isLocal: false }, currentUserId: USER });
  useWorkoutStore.setState(useWorkoutStore.getInitialState());
});

afterEach(() => {
  useWorkoutStore.setState(useWorkoutStore.getInitialState());
  jest.clearAllTimers();
  jest.useRealTimers();
});

describe('sugerencias por agarre al iniciar', () => {
  it('parte del último entrenamiento con el mismo agarre, no del más reciente', async () => {
    await createRoutine(SUPINO_ANCHO);
    await history(1, 40, [10, 9, 8], SUPINO_ANCHO);
    await history(4, 60, [12, 12, 12], PRONO_MEDIO); // más reciente, pero con otro agarre

    await store().startWorkoutFromRoutineDay(dayId);

    // Con el historial prono (60 kg al tope del rango) subiría a 65: no corresponde al agarre supino.
    expect(store().suggestions[JALON]).toMatchObject({ action: 'increase_reps', suggestedWeightKg: 40 });
    expect(jalon().sets.map((s) => s.weightKg)).toEqual([40, 40, 40]);
  });

  it('el ejercicio y sus series arrancan con el agarre de la rutina', async () => {
    await createRoutine(SUPINO_ANCHO);
    await store().startWorkoutFromRoutineDay(dayId);

    expect(jalon()).toMatchObject(SUPINO_ANCHO);
    expect(jalon().sets.every((s) => s.grip === 'supinated' && s.gripWidth === 'wide')).toBe(true);
    // Sin agarre en la rutina, el ejercicio de al lado no queda con agarre.
    const vuelos = requireWorkout().exercises.find((e) => e.exercise.id === VUELOS);
    expect(vuelos).toMatchObject(NONE);
  });

  it('con un agarre nuevo, parte de lo registrado antes sin agarre y lo avisa', async () => {
    await createRoutine(SUPINO_ANCHO);
    await history(1, 50, [10, 9, 8], NONE);

    await store().startWorkoutFromRoutineDay(dayId);

    expect(store().suggestions[JALON]).toMatchObject({ action: 'increase_reps', suggestedWeightKg: 50 });
    expect(store().suggestions[JALON]?.note).toContain('Sin historial con este agarre');
  });

  it('el respaldo no mezcla otros agarres: sin historial propio ni "sin agarre", es la primera vez', async () => {
    await createRoutine(SUPINO_ANCHO);
    await history(1, 60, [12, 12, 12], PRONO_MEDIO);

    await store().startWorkoutFromRoutineDay(dayId);

    expect(store().suggestions[JALON]?.action).toBe('start');
    expect(store().suggestions[JALON]?.note).toBeUndefined();
  });

  it('con historial del mismo agarre no avisa nada', async () => {
    await createRoutine(SUPINO_ANCHO);
    await history(1, 40, [10, 9, 8], SUPINO_ANCHO);
    await store().startWorkoutFromRoutineDay(dayId);
    expect(store().suggestions[JALON]?.note).toBeUndefined();
  });

  it('se guarda en la sesión activa con el agarre de cada serie', async () => {
    await createRoutine(PRONO_MEDIO);
    await store().startWorkoutFromRoutineDay(dayId);

    const persisted = await repos.workouts.getActiveWorkout(USER);
    const sets = persisted?.sets.filter((s) => s.exerciseId === JALON) ?? [];
    expect(sets).toHaveLength(3);
    expect(sets.every((s) => s.grip === 'pronated' && s.gripWidth === 'medium')).toBe(true);
  });
});

describe('setExerciseGrip', () => {
  it('sin series hechas, recalcula el peso con el historial del nuevo agarre', async () => {
    await createRoutine(SUPINO_ANCHO);
    await history(1, 40, [10, 9, 8], SUPINO_ANCHO);
    await history(4, 60, [12, 12, 12], PRONO_MEDIO);
    await store().startWorkoutFromRoutineDay(dayId);
    expect(jalon().sets.map((s) => s.weightKg)).toEqual([40, 40, 40]);

    await store().setExerciseGrip(JALON, PRONO_MEDIO);

    // Prono: 60 kg al tope del rango → sube a 65 (polea, +5 kg) y vuelve al piso de reps.
    expect(jalon()).toMatchObject(PRONO_MEDIO);
    expect(jalon().sets.map((s) => [s.weightKg, s.reps, s.grip])).toEqual([
      [65, 8, 'pronated'],
      [65, 8, 'pronated'],
      [65, 8, 'pronated'],
    ]);
    expect(store().suggestions[JALON]).toMatchObject({ action: 'increase_weight', suggestedWeightKg: 65 });
  });

  it('se persiste', async () => {
    await createRoutine(SUPINO_ANCHO);
    await store().startWorkoutFromRoutineDay(dayId);
    await store().setExerciseGrip(JALON, PRONO_MEDIO);

    const persisted = await repos.workouts.getActiveWorkout(USER);
    const sets = persisted?.sets.filter((s) => s.exerciseId === JALON) ?? [];
    expect(sets.every((s) => s.grip === 'pronated' && s.gripWidth === 'medium')).toBe(true);
  });

  it('con series hechas conserva el agarre de las completadas y los pesos de las pendientes', async () => {
    await createRoutine(SUPINO_ANCHO);
    await history(1, 40, [10, 9, 8], SUPINO_ANCHO);
    await history(4, 60, [12, 12, 12], PRONO_MEDIO);
    await store().startWorkoutFromRoutineDay(dayId);
    await store().completeSet(jalon().sets[0]?.id ?? '');

    await store().setExerciseGrip(JALON, PRONO_MEDIO);

    const [done, pending1, pending2] = jalon().sets;
    expect(done).toMatchObject({ isCompleted: true, grip: 'supinated', gripWidth: 'wide', weightKg: 40 });
    expect(pending1).toMatchObject({ isCompleted: false, grip: 'pronated', gripWidth: 'medium', weightKg: 40 });
    expect(pending2).toMatchObject({ isCompleted: false, grip: 'pronated', gripWidth: 'medium', weightKg: 40 });
    expect(jalon()).toMatchObject(PRONO_MEDIO);
  });

  it('una serie nueva usa el agarre vigente del ejercicio', async () => {
    await createRoutine(SUPINO_ANCHO);
    await store().startWorkoutFromRoutineDay(dayId);
    await store().setExerciseGrip(JALON, PRONO_MEDIO);
    await store().addSet(JALON);

    expect(jalon().sets).toHaveLength(4);
    expect(jalon().sets[3]).toMatchObject(PRONO_MEDIO);
  });

  it('no cambia nada si el agarre es el mismo', async () => {
    await createRoutine(SUPINO_ANCHO);
    await store().startWorkoutFromRoutineDay(dayId);
    const before = requireWorkout();
    await store().setExerciseGrip(JALON, SUPINO_ANCHO);
    expect(requireWorkout()).toBe(before);
  });

  it('descarta lo que el ejercicio no admite (mixto no existe en el jalón)', async () => {
    await createRoutine(NONE);
    await store().startWorkoutFromRoutineDay(dayId);
    await store().setExerciseGrip(JALON, { grip: 'mixed', gripWidth: 'wide' });
    expect(jalon()).toMatchObject({ grip: null, gripWidth: 'wide' });
  });

  it('quitar el agarre vuelve a "sin especificar"', async () => {
    await createRoutine(SUPINO_ANCHO);
    await store().startWorkoutFromRoutineDay(dayId);
    await store().setExerciseGrip(JALON, NONE);
    expect(jalon()).toMatchObject(NONE);
    expect(jalon().sets.every((s) => s.grip === null && s.gripWidth === null)).toBe(true);
  });

  it('falla si el ejercicio no está en la sesión', async () => {
    await createRoutine(NONE);
    await store().startWorkoutFromRoutineDay(dayId);
    await expect(store().setExerciseGrip('no-esta', SUPINO_ANCHO)).rejects.toThrow('no está en la sesión');
  });

  it('un ejercicio sin agarre posible no guarda ninguno', async () => {
    await createRoutine(NONE);
    await store().startWorkoutFromRoutineDay(dayId);
    await store().setExerciseGrip(VUELOS, PRONO_MEDIO);
    const vuelos = requireWorkout().exercises.find((e) => e.exercise.id === VUELOS);
    expect(vuelos).toMatchObject(NONE);
  });
});

describe('retomar una sesión con agarre', () => {
  it('recupera el agarre vigente y el de cada serie', async () => {
    await createRoutine(SUPINO_ANCHO);
    await store().startWorkoutFromRoutineDay(dayId);
    await store().completeSet(jalon().sets[0]?.id ?? '');
    await store().setExerciseGrip(JALON, PRONO_MEDIO);

    // Simula cerrar y reabrir la app.
    useWorkoutStore.setState(useWorkoutStore.getInitialState());
    expect(await store().resumeWorkoutIfActive()).toBe(true);

    expect(jalon()).toMatchObject(PRONO_MEDIO);
    expect(jalon().sets.map((s) => [s.isCompleted, s.grip])).toEqual([
      [true, 'supinated'],
      [false, 'pronated'],
      [false, 'pronated'],
    ]);
  });
});

describe('reemplazar un ejercicio con agarre', () => {
  it('el reemplazo conserva solo el agarre que admite', async () => {
    await createRoutine(SUPINO_ANCHO);
    await store().startWorkoutFromRoutineDay(dayId);
    const extension = await repos.exercises.getById(EXTENSION_CUADRICEPS);
    if (!extension) throw new Error('falta el ejercicio');

    await store().replaceExercise(JALON, extension);

    const replaced = requireWorkout().exercises[0];
    expect(replaced?.exercise.id).toBe(EXTENSION_CUADRICEPS);
    expect(replaced).toMatchObject(NONE);
    expect(replaced?.sets.every((s) => s.grip === null && s.gripWidth === null)).toBe(true);
  });
});
