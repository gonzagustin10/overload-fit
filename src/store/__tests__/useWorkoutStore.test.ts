import { getRepositories, type Repositories } from '../../db/repositories';
import { createRepositories } from '../../db/repositories/createRepositories';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import { getRestNotifier } from '../../services/restNotifications';
import { useAuthStore } from '../useAuthStore';
import { useProfileStore } from '../useProfileStore';
import { useWorkoutStore, type ActiveWorkout } from '../useWorkoutStore';

// Repositorios reales sobre SQLite en memoria en lugar de expo-sqlite.
jest.mock('../../db/repositories', () => ({ getRepositories: jest.fn() }));
jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const PRESS_INCLINADO = '00000000-0000-4000-8000-000000000002';
const JALON = '00000000-0000-4000-8000-000000000007';
const VUELOS = '00000000-0000-4000-8000-00000000000f';

const NOW = new Date('2026-10-11T10:00:00.000Z');

let repos: Repositories;
let torsoDayId: string;

const store = () => useWorkoutStore.getState();

function requireWorkout(): ActiveWorkout {
  const workout = store().activeWorkout;
  if (!workout) throw new Error('no hay sesión activa');
  return workout;
}

const exerciseOf = (exerciseId: string) => {
  const exercise = requireWorkout().exercises.find((e) => e.exercise.id === exerciseId);
  if (!exercise) throw new Error(`falta ${exerciseId}`);
  return exercise;
};

const firstSetId = (exerciseId: string): string => exerciseOf(exerciseId).sets[0]?.id ?? '';

beforeEach(async () => {
  jest.useFakeTimers({ now: NOW });

  const db = createTestDatabase();
  repos = createRepositories(db);
  jest.mocked(getRepositories).mockResolvedValue(repos);

  useAuthStore.setState({ user: { id: USER, email: null, displayName: null, isLocal: false }, currentUserId: USER });
  useWorkoutStore.setState(useWorkoutStore.getInitialState());

  const routine = await repos.routines.save(
    {
      name: 'Torso / Pierna',
      template: 'upper_lower_4',
      isActive: true,
      days: [
        {
          name: 'Torso A',
          exercises: [
            { exerciseId: PRESS_INCLINADO, targetSets: 3, repRangeMin: 6, repRangeMax: 8, restSeconds: 120 },
            { exerciseId: JALON, targetSets: 3, repRangeMin: 8, repRangeMax: 12, restSeconds: 90 },
            { exerciseId: VUELOS, targetSets: 2, repRangeMin: 12, repRangeMax: 15, restSeconds: 60 },
          ],
        },
      ],
    },
    USER,
  );
  torsoDayId = routine.days[0]?.id ?? '';

  // Sesión anterior: press al tope del rango, jalón todavía no, vuelos nunca hechos.
  const lastWeek = (exerciseId: string, weightKg: number, reps: number[]) =>
    reps.map((r, i) => ({ exerciseId, setNumber: i + 1, weightKg, reps: r, isCompleted: true }));
  await repos.workouts.saveWorkout(
    {
      splitDayId: torsoDayId,
      splitDayName: 'Torso A',
      startedAt: '2026-10-04T10:00:00.000Z',
      finishedAt: '2026-10-04T11:00:00.000Z',
    },
    [...lastWeek(PRESS_INCLINADO, 40, [8, 8, 8]), ...lastWeek(JALON, 50, [10, 9, 8])],
    USER,
  );
});

afterEach(() => {
  // Detiene el ticker si algún test dejó la sesión abierta.
  useWorkoutStore.setState(useWorkoutStore.getInitialState());
  jest.clearAllTimers();
  jest.useRealTimers();
});

describe('startWorkoutFromRoutineDay', () => {
  it('inicia la sesión con las series precargadas según la sobrecarga progresiva', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);

    const workout = requireWorkout();
    expect(workout.splitDayName).toBe('Torso A');
    expect(workout.exercises.map((e) => e.exercise.id)).toEqual([PRESS_INCLINADO, JALON, VUELOS]);

    const { suggestions } = store();
    // Press: 8/8/8 en rango 6-8 → sube a 42.5 kg y vuelve a 6 reps.
    expect(suggestions[PRESS_INCLINADO]).toMatchObject({ action: 'increase_weight', suggestedWeightKg: 42.5 });
    expect(exerciseOf(PRESS_INCLINADO).sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [42.5, 6],
      [42.5, 6],
      [42.5, 6],
    ]);
    // Jalón: 10/9/8 en rango 8-12 → mantiene 50 kg y suma +1 (cerca del tope) o +2 (lejos).
    expect(suggestions[JALON]?.action).toBe('increase_reps');
    expect(exerciseOf(JALON).sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [50, 11],
      [50, 11],
      [50, 10],
    ]);
    // Vuelos: sin historial → peso a elegir, reps en el piso del rango.
    expect(suggestions[VUELOS]?.action).toBe('start');
    expect(exerciseOf(VUELOS).sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [0, 12],
      [0, 12],
    ]);

    // Quedó persistida como sesión activa.
    const persisted = await repos.workouts.getActiveWorkout(USER);
    expect(persisted?.id).toBe(workout.id);
    expect(persisted?.sets).toHaveLength(8);
  });

  it('no permite iniciar una segunda sesión en paralelo', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    await expect(store().startWorkoutFromRoutineDay(torsoDayId)).rejects.toThrow('Ya hay una sesión');
  });

  it('informa el error si el día no existe', async () => {
    await expect(store().startWorkoutFromRoutineDay('no-existe')).rejects.toThrow('no existe');
    expect(store().error).toMatch('no existe');
    expect(store().activeWorkout).toBeNull();
  });
});

describe('incremento según equipamiento', () => {
  it('poleas y máquinas suben de a 5 kg; mancuernas de a 2,5 kg', async () => {
    // Sesión más reciente: jalón (polea) al tope del rango 8-12 en todas las series.
    await repos.workouts.saveWorkout(
      {
        splitDayId: torsoDayId,
        splitDayName: 'Torso A',
        startedAt: '2026-10-08T10:00:00.000Z',
        finishedAt: '2026-10-08T11:00:00.000Z',
      },
      [1, 2, 3].map((setNumber) => ({ exerciseId: JALON, setNumber, weightKg: 50, reps: 12, isCompleted: true })),
      USER,
    );

    await store().startWorkoutFromRoutineDay(torsoDayId);

    expect(store().suggestions[JALON]).toMatchObject({ action: 'increase_weight', suggestedWeightKg: 55 });
    expect(exerciseOf(JALON).sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [55, 8],
      [55, 8],
      [55, 8],
    ]);
    // El press (mancuernas) de la semana anterior sigue subiendo de a 2,5 kg.
    expect(store().suggestions[PRESS_INCLINADO]?.suggestedWeightKg).toBe(42.5);
  });
});

describe('updateSet', () => {
  it('actualiza de forma inmutable y autoguarda', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const before = requireWorkout();
    const pressBefore = exerciseOf(PRESS_INCLINADO);
    const jalonBefore = exerciseOf(JALON);
    const setId = firstSetId(PRESS_INCLINADO);

    await store().updateSet(setId, { weightKg: 45, reps: 5 });

    const after = requireWorkout();
    expect(after).not.toBe(before);
    expect(exerciseOf(PRESS_INCLINADO)).not.toBe(pressBefore);
    expect(exerciseOf(JALON)).toBe(jalonBefore); // lo no tocado conserva la referencia
    expect(pressBefore.sets[0]).toMatchObject({ weightKg: 42.5, reps: 6 }); // el estado previo no mutó
    expect(exerciseOf(PRESS_INCLINADO).sets[0]).toMatchObject({ weightKg: 45, reps: 5 });

    const persisted = await repos.workouts.getWorkoutById(after.id, USER);
    expect(persisted?.sets.find((s) => s.id === setId)).toMatchObject({ weightKg: 45, reps: 5 });
  });

  it('agrupa cambios rápidos en guardados secuenciales con el último estado', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const saveSpy = jest.spyOn(repos.workouts, 'saveWorkout');
    const setId = firstSetId(JALON);

    const saves = [50, 52.5, 55, 57.5].map((weightKg) => store().updateSet(setId, { weightKg }));
    await Promise.all(saves);

    expect(saveSpy.mock.calls.length).toBeLessThan(4);
    const persisted = await repos.workouts.getWorkoutById(requireWorkout().id, USER);
    expect(persisted?.sets.find((s) => s.id === setId)?.weightKg).toBe(57.5);
  });

  it('rechaza valores inválidos sin tocar el estado', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const before = requireWorkout();

    expect(() => store().updateSet(firstSetId(JALON), { reps: -1 })).toThrow('repeticiones');
    expect(requireWorkout()).toBe(before);
  });
});

describe('completeSet y temporizador de descanso', () => {
  it('marca la serie y arranca el descanso configurado para el ejercicio', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const setId = firstSetId(PRESS_INCLINADO);

    await store().completeSet(setId);

    expect(exerciseOf(PRESS_INCLINADO).sets[0]).toMatchObject({
      isCompleted: true,
      completedAt: NOW.toISOString(),
    });
    expect(store().restTimer).toMatchObject({
      status: 'running',
      exerciseId: PRESS_INCLINADO,
      totalSeconds: 120,
      remainingSeconds: 120,
    });

    const persisted = await repos.workouts.getWorkoutById(requireWorkout().id, USER);
    expect(persisted?.sets.find((s) => s.id === setId)?.isCompleted).toBe(true);
  });

  it('descuenta el descanso con el ticker, se puede pausar y termina solo', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    await store().completeSet(firstSetId(JALON)); // 90 s

    jest.advanceTimersByTime(30_000);
    expect(store().restTimer.remainingSeconds).toBe(60);
    expect(store().elapsedSeconds).toBe(30);

    store().pauseRestTimer();
    jest.advanceTimersByTime(20_000);
    expect(store().restTimer).toMatchObject({ status: 'paused', remainingSeconds: 60 });
    expect(store().elapsedSeconds).toBe(50); // el cronómetro de la sesión sigue

    store().resumeRestTimer();
    store().addRestTime(15);
    jest.advanceTimersByTime(74_000);
    expect(store().restTimer.remainingSeconds).toBe(1);

    jest.advanceTimersByTime(1_000);
    expect(store().restTimer.status).toBe('idle');
  });

  it('completar una serie ya completada no reinicia el descanso', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const setId = firstSetId(JALON);
    await store().completeSet(setId);
    jest.advanceTimersByTime(10_000);

    await store().completeSet(setId);
    expect(store().restTimer.remainingSeconds).toBe(80);
  });

  it('desmarcar una serie limpia completedAt', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const setId = firstSetId(JALON);
    await store().completeSet(setId);
    await store().updateSet(setId, { isCompleted: false });

    expect(exerciseOf(JALON).sets[0]).toMatchObject({ isCompleted: false, completedAt: null });
  });
});

describe('addSet / removeSet', () => {
  it('agrega una serie copiando peso y reps de la última y la persiste', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const jalonBefore = exerciseOf(JALON);
    await store().updateSet(jalonBefore.sets[2]?.id ?? '', { weightKg: 55, reps: 9 });

    await store().addSet(JALON);

    const sets = exerciseOf(JALON).sets;
    expect(sets).toHaveLength(4);
    expect(sets[3]).toMatchObject({ setNumber: 4, weightKg: 55, reps: 9, isCompleted: false, isWarmup: false });
    const persisted = await repos.workouts.getWorkoutById(requireWorkout().id, USER);
    expect(persisted?.sets.filter((s) => s.exerciseId === JALON)).toHaveLength(4);
  });

  it('elimina una serie, renumera las siguientes y la borra lógicamente', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const [first, second, third] = exerciseOf(PRESS_INCLINADO).sets;
    const pressBefore = exerciseOf(PRESS_INCLINADO);
    const jalonBefore = exerciseOf(JALON);

    await store().removeSet(second?.id ?? '');

    const sets = exerciseOf(PRESS_INCLINADO).sets;
    expect(sets.map((s) => [s.id, s.setNumber])).toEqual([
      [first?.id, 1],
      [third?.id, 2],
    ]);
    expect(sets[0]).toBe(pressBefore.sets[0]); // la serie sin cambios conserva la referencia
    expect(exerciseOf(JALON)).toBe(jalonBefore);

    const persisted = await repos.workouts.getWorkoutById(requireWorkout().id, USER);
    expect(persisted?.sets.filter((s) => s.exerciseId === PRESS_INCLINADO).map((s) => s.setNumber)).toEqual([1, 2]);
  });
});

describe('restCompletedAt', () => {
  it('se marca cuando el descanso termina solo, no al omitirlo', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    await store().completeSet(firstSetId(JALON));
    store().skipRestTimer();
    jest.advanceTimersByTime(120_000);
    expect(store().restCompletedAt).toBeNull();

    await store().completeSet(exerciseOf(JALON).sets[1]?.id ?? '');
    jest.advanceTimersByTime(90_000);
    expect(store().restTimer.status).toBe('idle');
    expect(store().restCompletedAt).toBe(Date.now());
  });
});

describe('notificación de fin de descanso', () => {
  // Mock global de jest.setup.ts: un notifier espía.
  const notifier = getRestNotifier();

  beforeEach(() => {
    jest.mocked(notifier.schedule).mockClear();
    jest.mocked(notifier.cancel).mockClear();
  });

  it('se programa al completar una serie con los segundos del ejercicio', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    await store().completeSet(firstSetId(PRESS_INCLINADO));
    expect(notifier.schedule).toHaveBeenCalledWith(120, 'Press inclinado con mancuernas');
  });

  it('se cancela al omitir o pausar, y se reprograma al reanudar o sumar tiempo', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    await store().completeSet(firstSetId(JALON)); // 90 s

    jest.advanceTimersByTime(30_000);
    store().addRestTime(30);
    expect(notifier.schedule).toHaveBeenLastCalledWith(90, 'Jalón al pecho'); // 60 restantes + 30

    store().pauseRestTimer();
    expect(notifier.cancel).toHaveBeenCalledTimes(1);

    store().resumeRestTimer();
    expect(notifier.schedule).toHaveBeenLastCalledWith(90, 'Jalón al pecho');

    store().skipRestTimer();
    expect(notifier.cancel).toHaveBeenCalledTimes(2);
  });

  it('se cancela al finalizar la sesión', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    await store().completeSet(firstSetId(JALON));
    jest.mocked(notifier.cancel).mockClear();

    await store().finishWorkout();
    expect(notifier.cancel).toHaveBeenCalled();
  });
});

describe('finishWorkout', () => {
  it('finaliza, guarda, limpia el estado y alimenta la próxima sugerencia', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const workoutId = requireWorkout().id;
    for (const set of exerciseOf(PRESS_INCLINADO).sets) {
      await store().completeSet(set.id);
    }
    jest.advanceTimersByTime(45 * 60_000);

    const saved = await store().finishWorkout();

    expect(saved.id).toBe(workoutId);
    expect(saved.finishedAt).toBe('2026-10-11T10:45:00.000Z');
    expect(store().activeWorkout).toBeNull();
    expect(store().restTimer.status).toBe('idle');
    expect(jest.getTimerCount()).toBe(0); // ticker detenido

    expect(await repos.workouts.getActiveWorkout(USER)).toBeNull();
    const last = await repos.workouts.getLastSessionForExercise(PRESS_INCLINADO, USER);
    expect(last?.workoutLog.id).toBe(workoutId);
    expect(last?.sets.filter((s) => s.isCompleted)).toHaveLength(3);
  });
});

describe('resumeWorkoutIfActive', () => {
  it('recupera la sesión en curso tras un cierre inesperado', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const setId = firstSetId(PRESS_INCLINADO);
    await store().updateSet(setId, { weightKg: 45 });
    await store().completeSet(setId);
    const original = requireWorkout();

    // Simula que la app se cerró: se pierde el estado en memoria.
    useWorkoutStore.setState(useWorkoutStore.getInitialState());
    jest.clearAllTimers();
    jest.advanceTimersByTime(10 * 60_000);

    expect(await store().resumeWorkoutIfActive()).toBe(true);

    const resumed = requireWorkout();
    expect(resumed.id).toBe(original.id);
    expect(resumed.exercises.map((e) => e.exercise.id)).toEqual([PRESS_INCLINADO, JALON, VUELOS]);
    expect(exerciseOf(PRESS_INCLINADO)).toMatchObject({ restSeconds: 120, repRangeMin: 6, repRangeMax: 8 });
    expect(exerciseOf(PRESS_INCLINADO).sets[0]).toMatchObject({ weightKg: 45, isCompleted: true });
    expect(store().elapsedSeconds).toBe(600);
    expect(store().suggestions[PRESS_INCLINADO]?.action).toBe('increase_weight');
  });

  it('devuelve false si no hay sesión en curso', async () => {
    expect(await store().resumeWorkoutIfActive()).toBe(false);
    expect(store().activeWorkout).toBeNull();
  });
});

describe('moveExercise (cambiar el orden en la sesión)', () => {
  it('mueve el ejercicio solo en la sesión y el orden se conserva al retomarla', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    store().moveExercise(JALON, 0);
    expect(requireWorkout().exercises.map((e) => e.exercise.id)).toEqual([JALON, PRESS_INCLINADO, VUELOS]);

    store().moveExercise(VUELOS, 99); // fuera de rango: queda al final
    expect(requireWorkout().exercises.map((e) => e.exercise.id)).toEqual([JALON, PRESS_INCLINADO, VUELOS]);

    await store().completeSet(firstSetId(JALON));
    useWorkoutStore.setState(useWorkoutStore.getInitialState());
    jest.clearAllTimers();

    await store().resumeWorkoutIfActive();
    // El ya empezado va primero; el resto, en el orden de la rutina.
    expect(requireWorkout().exercises.map((e) => e.exercise.id)).toEqual([JALON, PRESS_INCLINADO, VUELOS]);
    // La rutina no cambió.
    const day = await repos.routines.getDayById(torsoDayId, USER);
    expect(day?.exercises.map((e) => e.exerciseId)).toEqual([PRESS_INCLINADO, JALON, VUELOS]);
  });
});

describe('replaceExercise (máquina ocupada)', () => {
  const PRESS_INCLINADO_BARRA = '00000000-0000-4000-8000-000000000003';

  it('ofrece alternativas que no están en la sesión, con su sugerencia de peso', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const options = await store().getReplacementOptions(PRESS_INCLINADO);

    expect(options[0]?.exercise.id).toBe(PRESS_INCLINADO_BARRA);
    expect(options.map((o) => o.exercise.id)).not.toContain(JALON);
    expect(options[0]?.suggestion.action).toBe('start'); // nunca se hizo
  });

  it('reemplaza en su lugar, con el mismo objetivo, y lo guarda (también al retomar)', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const slot = exerciseOf(PRESS_INCLINADO).routineExerciseId;
    const barra = await repos.exercises.getById(PRESS_INCLINADO_BARRA);
    if (!barra) throw new Error('falta el ejercicio');

    await store().replaceExercise(PRESS_INCLINADO, barra);

    const workout = requireWorkout();
    expect(workout.exercises.map((e) => e.exercise.id)).toEqual([PRESS_INCLINADO_BARRA, JALON, VUELOS]);
    expect(exerciseOf(PRESS_INCLINADO_BARRA)).toMatchObject({ routineExerciseId: slot, targetSets: 3, repRangeMin: 6 });
    expect(exerciseOf(PRESS_INCLINADO_BARRA).sets).toHaveLength(3);

    const saved = await repos.workouts.getActiveWorkout(USER);
    expect(saved?.sets.some((s) => s.exerciseId === PRESS_INCLINADO)).toBe(false);
    expect(saved?.sets.filter((s) => s.exerciseId === PRESS_INCLINADO_BARRA)).toHaveLength(3);

    useWorkoutStore.setState(useWorkoutStore.getInitialState());
    jest.clearAllTimers();
    await store().resumeWorkoutIfActive();
    expect(exerciseOf(PRESS_INCLINADO_BARRA).exercise.name).toBe('Press inclinado con barra');
  });

  it('no reemplaza un ejercicio con series completadas', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    await store().completeSet(firstSetId(PRESS_INCLINADO));
    const barra = await repos.exercises.getById(PRESS_INCLINADO_BARRA);
    if (!barra) throw new Error('falta el ejercicio');

    await expect(store().replaceExercise(PRESS_INCLINADO, barra)).rejects.toThrow(/series completadas/);
  });
});

describe('progresión según el orden en que se hicieron los ejercicios', () => {
  it('si se adelanta un ejercicio, la próxima sesión vuelve al orden y lo tiene en cuenta', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    store().moveExercise(JALON, 0);
    for (const id of [JALON, PRESS_INCLINADO]) {
      for (const set of exerciseOf(id).sets) {
        jest.advanceTimersByTime(60_000);
        await store().completeSet(set.id);
      }
    }
    await store().finishWorkout();

    jest.advanceTimersByTime(7 * 24 * 3_600_000);
    await store().startWorkoutFromRoutineDay(torsoDayId);

    expect(requireWorkout().exercises.map((e) => e.exercise.id)).toEqual([PRESS_INCLINADO, JALON, VUELOS]);
    expect(store().suggestions[JALON]?.note).toMatch(/antes de lo habitual/);
    expect(store().suggestions[PRESS_INCLINADO]?.note).toMatch(/más tarde/);
    expect(store().suggestions[VUELOS]?.note).toBeUndefined();
  });
});

describe('fase 2: tipos de serie, superseries y calentamiento', () => {
  it('cambiar el tipo de serie mantiene isWarmup en sincronía y se guarda', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    const setId = firstSetId(PRESS_INCLINADO);

    await store().updateSet(setId, { setType: 'warmup' });
    expect(exerciseOf(PRESS_INCLINADO).sets[0]).toMatchObject({ setType: 'warmup', isWarmup: true });

    await store().updateSet(setId, { setType: 'drop' });
    expect(exerciseOf(PRESS_INCLINADO).sets[0]).toMatchObject({ setType: 'drop', isWarmup: false });
    const saved = await repos.workouts.getActiveWorkout(USER);
    expect(saved?.sets.find((s) => s.id === setId)).toMatchObject({ setType: 'drop', isWarmup: false });
  });

  it('en una superserie no hay descanso hasta el último ejercicio del grupo', async () => {
    const day = await repos.routines.getDayById(torsoDayId, USER);
    const routine = (await repos.routines.getAll(USER))[0];
    if (!day || !routine) throw new Error('falta la rutina');
    await repos.routines.save(
      {
        id: routine.id,
        name: routine.name,
        template: routine.template,
        isActive: true,
        days: [
          {
            id: day.id,
            name: day.name,
            exercises: day.exercises.map((e, i) => ({ ...e, supersetGroup: i < 2 ? 1 : null })),
          },
        ],
      },
      USER,
    );

    await store().startWorkoutFromRoutineDay(torsoDayId);
    expect(requireWorkout().exercises.map((e) => e.supersetGroup)).toEqual([1, 1, null]);

    await store().completeSet(firstSetId(PRESS_INCLINADO));
    expect(store().restTimer.status).toBe('idle');

    await store().completeSet(firstSetId(JALON));
    expect(store().restTimer).toMatchObject({ status: 'running', totalSeconds: 90 });
  });

  it('con calentamiento agrega series de aproximación al primer ejercicio de cada músculo', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId, { warmup: true });

    // Press inclinado (pecho, 42,5 kg de trabajo, mancuernas de a 2,5): 50 % y 70 %.
    expect(exerciseOf(PRESS_INCLINADO).sets.map((s) => [s.setNumber, s.setType, s.weightKg, s.reps])).toEqual([
      [1, 'warmup', 22.5, 8],
      [2, 'warmup', 30, 5],
      [3, 'normal', 42.5, 6],
      [4, 'normal', 42.5, 6],
      [5, 'normal', 42.5, 6],
    ]);
    // Jalón (espalda, 50 kg en polea de a 5): 25 y 35 kg.
    expect(exerciseOf(JALON).sets.filter((s) => s.isWarmup).map((s) => s.weightKg)).toEqual([25, 35]);
    // Vuelos: sin peso de referencia, sin calentamiento.
    expect(exerciseOf(VUELOS).sets.some((s) => s.isWarmup)).toBe(false);
  });
});

describe('fase 3: peso inicial estimado', () => {
  afterEach(() => useProfileStore.setState(useProfileStore.getInitialState()));

  it('con perfil completo, un ejercicio nunca hecho arranca con el peso estimado', async () => {
    const profile = useProfileStore.getState().profile;
    useProfileStore.setState({
      profile: { ...profile, sex: 'male', experience: 'beginner' },
      bodyWeights: [
        { id: 'w', userId: USER, loggedOn: '2026-10-01', weightKg: 80, createdAt: '', updatedAt: '', deletedAt: null },
      ],
    });

    await store().startWorkoutFromRoutineDay(torsoDayId);

    // Vuelos laterales: 0,08 × 80 = 6,4 de 1RM → 15 + 3 reps → 4 kg → 2,5 kg.
    expect(store().suggestions[VUELOS]).toMatchObject({
      action: 'start',
      suggestedWeightKg: 2.5,
      startingLoad: { assumedBodyWeight: false, atMinimum: false },
    });
    expect(exerciseOf(VUELOS).sets.map((s) => s.weightKg)).toEqual([2.5, 2.5]);
    // Los que tienen historial siguen la progresión normal.
    expect(store().suggestions[PRESS_INCLINADO]?.startingLoad).toBeUndefined();
  });

  it('sin sexo o experiencia no estima: el peso queda para que lo elija el usuario', async () => {
    await store().startWorkoutFromRoutineDay(torsoDayId);
    expect(exerciseOf(VUELOS).sets.map((s) => s.weightKg)).toEqual([0, 0]);
  });
});
