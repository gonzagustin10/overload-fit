import { getRepositories, type Repositories } from '../../db/repositories';
import { createRepositories } from '../../db/repositories/createRepositories';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import type { Exercise } from '../../types/types';
import { useAuthStore } from '../useAuthStore';
import { useRecordsStore } from '../useRecordsStore';
import { useWorkoutStore, type ActiveSet, type ActiveWorkout } from '../useWorkoutStore';

jest.mock('../../db/repositories', () => ({ getRepositories: jest.fn() }));
jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const PRESS = '00000000-0000-4000-8000-000000000002';
const DOMINADAS = '00000000-0000-4000-8000-000000000008';

let repos: Repositories;

const activeSet = (id: string, weightKg: number, reps: number, isCompleted = true): ActiveSet => ({
  id,
  setNumber: Number(id.replace(/\D/g, '')) || 1,
  weightKg,
  reps,
  isCompleted,
  isWarmup: false,
  setType: 'normal',
  rpe: null,
  completedAt: null,
  grip: null,
  gripWidth: null,
});

async function startSession(sets: Record<string, ActiveSet[]>): Promise<void> {
  const exercises = await Promise.all(
    Object.entries(sets).map(async ([exerciseId, s]) => ({
      exercise: (await repos.exercises.getById(exerciseId)) as Exercise,
      routineExerciseId: null,
      targetSets: 3,
      repRangeMin: 6,
      repRangeMax: 8,
      restSeconds: 90,
      weightIncrementKg: null,
      supersetGroup: null,
      grip: null,
      gripWidth: null,
      sets: s,
    })),
  );
  const workout: ActiveWorkout = {
    id: 'current',
    splitDayId: null,
    splitDayName: 'Torso A',
    startedAt: '2026-10-20T10:00:00.000Z',
    notes: null,
    exercises,
  };
  useWorkoutStore.setState({ activeWorkout: workout });
  await useRecordsStore.getState().loadForActiveWorkout();
}

beforeEach(async () => {
  repos = createRepositories(createTestDatabase());
  jest.mocked(getRepositories).mockResolvedValue(repos);
  useAuthStore.setState({ user: { id: USER, email: null, displayName: null, isLocal: false }, currentUserId: USER });
  useRecordsStore.getState().reset();

  await repos.workouts.saveWorkout(
    { splitDayId: null, splitDayName: 'Torso A', startedAt: '2026-10-10T10:00:00.000Z', finishedAt: '2026-10-10T11:00:00.000Z' },
    [
      { exerciseId: PRESS, setNumber: 1, weightKg: 30, reps: 8, isCompleted: true },
      { exerciseId: DOMINADAS, setNumber: 1, weightKg: 0, reps: 10, isCompleted: true },
    ],
    USER,
  );
});

describe('useRecordsStore', () => {
  it('celebra una serie que supera el historial', async () => {
    await startSession({ [PRESS]: [activeSet('s1', 32.5, 8)] });

    useRecordsStore.getState().checkCompletedSet('s1');

    expect(useRecordsStore.getState().celebration).toMatchObject({
      exerciseName: 'Press inclinado con mancuernas',
      kinds: ['weight', 'one_rep_max', 'set_volume'],
      weightKg: 32.5,
      reps: 8,
    });
  });

  it('no repite la celebración con una serie peor que la anterior de la sesión', async () => {
    await startSession({ [PRESS]: [activeSet('s1', 35, 8), activeSet('s2', 32.5, 8)] });

    useRecordsStore.getState().checkCompletedSet('s2');

    expect(useRecordsStore.getState().celebration).toBeNull();
  });

  it('ignora series sin completar y ejercicios hechos por primera vez', async () => {
    const VUELOS = '00000000-0000-4000-8000-00000000000f';
    await startSession({ [PRESS]: [activeSet('s1', 40, 8, false)], [VUELOS]: [activeSet('s2', 10, 12)] });

    useRecordsStore.getState().checkCompletedSet('s1');
    useRecordsStore.getState().checkCompletedSet('s2');

    expect(useRecordsStore.getState().celebration).toBeNull();
  });

  it('compara solo con el mismo agarre: 50 kg supino no bate los 60 kg del historial prono', async () => {
    await repos.workouts.saveWorkout(
      { splitDayId: null, splitDayName: 'Torso A', startedAt: '2026-10-12T10:00:00.000Z', finishedAt: '2026-10-12T11:00:00.000Z' },
      [{ exerciseId: PRESS, setNumber: 1, weightKg: 60, reps: 8, isCompleted: true, grip: 'pronated' }],
      USER,
    );
    await startSession({ [PRESS]: [{ ...activeSet('s1', 50, 8), grip: 'supinated' }] });

    useRecordsStore.getState().checkCompletedSet('s1');

    // Sin historial con agarre supino no hay con qué compararlo: la primera vez no cuenta.
    expect(useRecordsStore.getState().celebration).toBeNull();
  });

  it('celebra un récord dentro del mismo agarre aunque otro agarre tenga más peso', async () => {
    await repos.workouts.saveWorkout(
      { splitDayId: null, splitDayName: 'Torso A', startedAt: '2026-10-12T10:00:00.000Z', finishedAt: '2026-10-12T11:00:00.000Z' },
      [
        { exerciseId: PRESS, setNumber: 1, weightKg: 60, reps: 8, isCompleted: true, grip: 'pronated' },
        { exerciseId: PRESS, setNumber: 2, weightKg: 40, reps: 8, isCompleted: true, grip: 'supinated' },
      ],
      USER,
    );
    await startSession({ [PRESS]: [{ ...activeSet('s1', 45, 8), grip: 'supinated' }] });

    useRecordsStore.getState().checkCompletedSet('s1');

    expect(useRecordsStore.getState().celebration).toMatchObject({ weightKg: 45, reps: 8 });
  });

  it('con peso corporal celebra más repeticiones', async () => {
    await startSession({ [DOMINADAS]: [activeSet('s1', 0, 11)] });

    useRecordsStore.getState().checkCompletedSet('s1');

    expect(useRecordsStore.getState().celebration?.kinds).toEqual(['reps']);
  });
});
