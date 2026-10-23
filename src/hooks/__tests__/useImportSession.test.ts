import { act, renderHook } from '@testing-library/react-native';

import { getRepositories, type Repositories } from '../../db/repositories';
import { createRepositories } from '../../db/repositories/createRepositories';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import { pickCsvFile } from '../../services/importFile';
import { useAuthStore } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useImportSession } from '../useImportSession';

jest.mock('../../db/repositories', () => ({ getRepositories: jest.fn() }));
jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));
// expo-document-picker y expo-file-system son módulos nativos.
jest.mock('../../services/importFile', () => ({
  pickCsvFile: jest.fn(),
  ImportFileError: class ImportFileError extends Error {},
}));

const USER = '11111111-1111-4111-8111-111111111111';

const STRONG = `"Date";"Workout Name";"Duration (sec)";"Exercise Name";"Set Order";"Weight";"Reps"
"2025-04-29 12:00:00";"Pecho";"3600";"Bench Press (Barbell)";"1";"225";"5"
"2025-04-29 12:00:00";"Pecho";"3600";"Zottman Curl";"1";"20";"10"
"2025-05-01 18:30:00";"Piernas";"2700";"Squat (Barbell)";"1";"315";"5"`;

let repos: Repositories;

const run = async <T,>(fn: () => Promise<T>): Promise<T> => {
  let result!: T;
  await act(async () => {
    result = await fn();
  });
  return result;
};

beforeEach(() => {
  repos = createRepositories(createTestDatabase());
  jest.mocked(getRepositories).mockResolvedValue(repos);
  jest.mocked(pickCsvFile).mockReset();
  useAuthStore.setState({ user: { id: USER, email: null, displayName: null, isLocal: false }, currentUserId: USER });
  useProfileStore.setState(useProfileStore.getInitialState());
});

describe('useImportSession', () => {
  it('elige el archivo y llega a la vista previa con el análisis', async () => {
    jest.mocked(pickCsvFile).mockResolvedValue({ name: 'strong.csv', text: STRONG });
    const { result } = renderHook(() => useImportSession());

    await run(() => result.current.chooseFile('strong'));

    expect(result.current.stage).toBe('preview');
    expect(result.current.error).toBeNull();
    expect(result.current.analysis?.totals).toMatchObject({ workouts: 2, exercises: 3, sets: 3 });
    expect(result.current.analysis?.unmatched.map((u) => u.name)).toEqual(['Zottman Curl']);
    expect(result.current.analysis?.weightUnitAsked).toBe(true);
  });

  it('cambiar la unidad del archivo recalcula los pesos', async () => {
    jest.mocked(pickCsvFile).mockResolvedValue({ name: 'strong.csv', text: STRONG });
    const { result } = renderHook(() => useImportSession());
    await run(() => result.current.chooseFile('strong'));
    const firstWeight = () => result.current.analysis?.workouts[0]?.exercises[0]?.sets[0]?.weightKg;

    expect(firstWeight()).toBe(225); // la unidad del perfil es kg
    act(() => result.current.setFileUnit('lb'));
    expect(firstWeight()).toBe(102.06);
  });

  it('cancelar el selector o elegir el archivo de la otra app no avanza', async () => {
    const { result } = renderHook(() => useImportSession());

    jest.mocked(pickCsvFile).mockResolvedValue(null);
    await run(() => result.current.chooseFile('strong'));
    expect(result.current.stage).toBe('source');
    expect(result.current.error).toBeNull();

    jest.mocked(pickCsvFile).mockResolvedValue({ name: 'strong.csv', text: STRONG });
    await run(() => result.current.chooseFile('hevy'));
    expect(result.current.stage).toBe('source');
    expect(result.current.error).toBe('Este archivo no parece una exportación de Hevy.');
  });

  it('muestra el error si el archivo no se puede leer', async () => {
    jest.mocked(pickCsvFile).mockRejectedValue(new Error('No pudimos leer el archivo.'));
    const { result } = renderHook(() => useImportSession());

    await run(() => result.current.chooseFile('strong'));

    expect(result.current.stage).toBe('source');
    expect(result.current.error).toContain('leer');
  });

  it('importa con lo elegido y deja el resultado y el historial actualizados', async () => {
    jest.mocked(pickCsvFile).mockResolvedValue({ name: 'strong.csv', text: STRONG });
    const { result } = renderHook(() => useImportSession());
    await run(() => result.current.chooseFile('strong'));

    act(() => result.current.setChoice('Zottman Curl', { kind: 'catalog', exerciseId: '00000000-0000-4000-8000-000000000013' }));
    await run(() => result.current.start());

    expect(result.current.stage).toBe('done');
    expect(result.current.summary).toMatchObject({ importedWorkouts: 2, importedSets: 3, failedWorkouts: 0 });
    expect(await repos.workouts.getWorkoutLogs(USER, 10)).toHaveLength(2);
    expect(result.current.progress).toEqual({ workoutsDone: 2, workoutsTotal: 2 });

    act(() => result.current.reset());
    expect(result.current.stage).toBe('source');
    expect(result.current.summary).toBeNull();
  });

  it('quitar una elección vuelve a omitir ese ejercicio', async () => {
    jest.mocked(pickCsvFile).mockResolvedValue({ name: 'strong.csv', text: STRONG });
    const { result } = renderHook(() => useImportSession());
    await run(() => result.current.chooseFile('strong'));

    act(() => result.current.setChoice('Zottman Curl', { kind: 'skip' }));
    act(() => result.current.setChoice('Zottman Curl', null));
    expect(result.current.choices).toEqual({});

    await run(() => result.current.start());
    expect(result.current.summary).toMatchObject({ importedWorkouts: 2, importedSets: 2, skippedExercises: ['Zottman Curl'] });
  });
});
