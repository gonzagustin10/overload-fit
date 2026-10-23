import { act, renderHook, waitFor } from '@testing-library/react-native';

import { getRepositories, type Repositories } from '../../db/repositories';
import { createRepositories } from '../../db/repositories/createRepositories';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import type { BodyWeightLog } from '../../types/types';
import { useRanks } from '../useRanks';

jest.mock('../../db/repositories', () => ({ getRepositories: jest.fn() }));
jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));
// useFocusEffect necesita un navegador: en el test se comporta como un efecto común.
jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => (require('react') as typeof import('react')).useEffect(effect, [effect]),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const BANCA = id(1);
const INCLINADO = id(2);
const SENTADILLA = id(27);
const DOMINADAS = id(8);

const weight = (kg: number): BodyWeightLog => ({ id: 'w', userId: USER, loggedOn: '2026-10-01', weightKg: kg, createdAt: '', updatedAt: '', deletedAt: null });

let repos: Repositories;

async function train() {
  await repos.workouts.saveWorkout(
    { splitDayId: null, splitDayName: 'Día', startedAt: '2026-10-10T10:00:00.000Z', finishedAt: '2026-10-10T11:00:00.000Z' },
    [
      { exerciseId: BANCA, setNumber: 1, weightKg: 80, reps: 5, isCompleted: true }, // 93,3 → 1,17 (Oro)
      { exerciseId: INCLINADO, setNumber: 1, weightKg: 40, reps: 8, isCompleted: true }, // 50,7 sobre 28 → 1,81 (Diamante)
      { exerciseId: SENTADILLA, setNumber: 1, weightKg: 60, reps: 5, isCompleted: true }, // 70 sobre 108 → 0,65 (Bronce)
      { exerciseId: DOMINADAS, setNumber: 1, weightKg: 0, reps: 10, isCompleted: true }, // sin rango
    ],
    USER,
  );
}

beforeEach(() => {
  repos = createRepositories(createTestDatabase());
  jest.mocked(getRepositories).mockResolvedValue(repos);
  useAuthStore.setState({ user: { id: USER, email: null, displayName: null, isLocal: false }, currentUserId: USER });
  useProfileStore.setState(useProfileStore.getInitialState());
});

describe('useRanks', () => {
  it('avisa qué falta cuando no hay sexo o peso corporal', async () => {
    const { result } = renderHook(() => useRanks());
    await waitFor(() => expect(result.current.state.status).toBe('missing'));
    expect(result.current.state).toEqual({ status: 'missing', missing: 'both' });

    act(() => useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, sex: 'male' } }));
    await waitFor(() => expect(result.current.state).toEqual({ status: 'missing', missing: 'body_weight' }));
  });

  it('con sexo y peso calcula los rangos por ejercicio, músculo y el general', async () => {
    await train();
    useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, sex: 'male' }, bodyWeights: [weight(80)] });

    const { result } = renderHook(() => useRanks());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    const state = result.current.state;
    if (state.status !== 'ready') throw new Error('no está listo');

    // Del mejor al peor puntaje; las dominadas (peso corporal) no tienen rango.
    expect(state.data.exercises.map((e) => [e.exercise.name, e.tierIndex])).toEqual([
      ['Press inclinado con mancuernas', 5],
      ['Press de banca con barra', 3],
      ['Sentadilla con barra', 1],
    ]);
    expect(state.data.muscles.map((m) => [m.muscleGroup, m.exerciseId])).toEqual([
      ['chest', INCLINADO],
      ['quads', SENTADILLA],
    ]);
    expect(state.data.global).toMatchObject({ muscleCount: 2 });
    expect(state.data.global?.score).toBeCloseTo((1.81 + 0.65) / 2, 1);
  });

  it('sin entrenamientos con peso no hay rangos pero tampoco error', async () => {
    useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, sex: 'female' }, bodyWeights: [weight(60)] });
    const { result } = renderHook(() => useRanks());
    await waitFor(() => expect(result.current.state.status).toBe('ready'));
    expect(result.current.state).toMatchObject({ data: { exercises: [], muscles: [], global: null } });
  });
});
