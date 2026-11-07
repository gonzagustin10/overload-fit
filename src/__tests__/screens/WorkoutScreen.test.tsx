import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import WorkoutScreen from '../../app/workout';
import { getRepositories, type Repositories } from '../../db/repositories';
import { createRepositories } from '../../db/repositories/createRepositories';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import { getRestNotifier } from '../../services/restNotifications';
import { useAuthStore } from '../../store/useAuthStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useWorkoutStore } from '../../store/useWorkoutStore';

// Stack.Screen se reemplaza por sus controles de header, para poder interactuar con ellos.
jest.mock('expo-router', () => ({
  router: { replace: jest.fn(), push: jest.fn(), back: jest.fn() },
  Stack: {
    Screen: ({ options }: { options?: { headerRight?: () => React.ReactNode } }) =>
      options?.headerRight?.() ?? null,
  },
}));
jest.mock('../../db/repositories', () => ({ getRepositories: jest.fn() }));
jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const PRESS_INCLINADO = '00000000-0000-4000-8000-000000000002';
const JALON = '00000000-0000-4000-8000-000000000007';
const VUELOS = '00000000-0000-4000-8000-00000000000f';

const PRESS = 'Press inclinado con mancuernas';

let repos: Repositories;

const store = () => useWorkoutStore.getState();
const pressSets = () => store().activeWorkout?.exercises.find((e) => e.exercise.id === PRESS_INCLINADO)?.sets ?? [];

/** Espera a que termine el autoguardado en segundo plano. */
const flushSaves = () => waitFor(() => expect(store().isSaving).toBe(false));

beforeEach(async () => {
  jest.useFakeTimers({ now: new Date('2026-10-11T10:00:00.000Z') });
  jest.mocked(router.replace).mockClear();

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
  const dayId = routine.days[0]?.id ?? '';

  // Semana pasada: press al tope (8/8/8 @ 40), jalón todavía no (10/9/8 @ 50).
  const sets = (exerciseId: string, weightKg: number, reps: number[]) =>
    reps.map((r, i) => ({ exerciseId, setNumber: i + 1, weightKg, reps: r, isCompleted: true }));
  await repos.workouts.saveWorkout(
    { splitDayId: dayId, splitDayName: 'Torso A', startedAt: '2026-10-04T10:00:00.000Z', finishedAt: '2026-10-04T11:00:00.000Z' },
    [...sets(PRESS_INCLINADO, 40, [8, 8, 8]), ...sets(JALON, 50, [10, 9, 8])],
    USER,
  );

  await store().startWorkoutFromRoutineDay(dayId);
});

afterEach(() => {
  useWorkoutStore.setState(useWorkoutStore.getInitialState());
  jest.clearAllTimers();
  jest.useRealTimers();
});

it('muestra cabecera, cronómetro y las insignias de progresión', () => {
  render(<WorkoutScreen />);

  expect(screen.getAllByText('Torso A').length).toBeGreaterThan(0);
  expect(screen.getByText('0:00')).toBeOnTheScreen();
  // La sesión muestra un ejercicio por vez: se recorren con Siguiente.
  expect(screen.getByText('Subí a 42.5 kg (+2.5) × 6-8 reps')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  expect(screen.getByText('Mantené 50 kg e intentá 11/11/10 reps')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  expect(screen.getByText('Primera vez: elegí un peso para 12-15 reps')).toBeOnTheScreen();
  fireEvent.press(screen.getByRole('button', { name: 'Anterior' }));
  fireEvent.press(screen.getByRole('button', { name: 'Anterior' }));

  act(() => { jest.advanceTimersByTime(65_000); });
  expect(screen.getByText('1:05')).toBeOnTheScreen();
});

it('editar peso y reps actualiza el store y autoguarda (acepta coma decimal)', async () => {
  render(<WorkoutScreen />);
  const weight = screen.getByLabelText(`Peso en kg, ${PRESS}, serie 1`);

  fireEvent.changeText(weight, ''); // valor intermedio: no se propaga
  expect(pressSets()[0]?.weightKg).toBe(42.5);

  fireEvent.changeText(weight, '45,5');
  fireEvent.changeText(screen.getByLabelText(`Repeticiones, ${PRESS}, serie 1`), '7');
  expect(pressSets()[0]).toMatchObject({ weightKg: 45.5, reps: 7 });

  await flushSaves();
  const persisted = await repos.workouts.getWorkoutById(store().activeWorkout?.id ?? '', USER);
  expect(persisted?.sets.find((s) => s.id === pressSets()[0]?.id)).toMatchObject({ weightKg: 45.5, reps: 7 });
});

it('completar una serie dispara el temporizador de descanso con sus controles', async () => {
  render(<WorkoutScreen />);

  fireEvent.press(screen.getByLabelText(`Completar ${PRESS}, serie 1`));
  expect(pressSets()[0]?.isCompleted).toBe(true);

  expect(screen.getByTestId('rest-timer')).toBeOnTheScreen();
  expect(screen.getByText('2:00')).toBeOnTheScreen(); // 120 s configurados para el press

  act(() => { jest.advanceTimersByTime(10_000); });
  expect(screen.getByText('1:50')).toBeOnTheScreen();

  expect(screen.getByText('Siguiente: Press inclinado con mancuernas · 42.5 × 6')).toBeOnTheScreen();

  fireEvent.press(screen.getByText('+15s'));
  expect(screen.getByText('2:05')).toBeOnTheScreen();
  fireEvent.press(screen.getByText('−15s'));
  fireEvent.press(screen.getByText('+15s'));
  fireEvent.press(screen.getByText('+15s'));
  expect(screen.getByText('2:20')).toBeOnTheScreen();

  fireEvent.press(screen.getByText('Pausar'));
  act(() => { jest.advanceTimersByTime(30_000); });
  expect(screen.getByText('2:20')).toBeOnTheScreen();
  fireEvent.press(screen.getByText('Reanudar'));

  fireEvent.press(screen.getByText('Saltar'));
  expect(screen.queryByTestId('rest-timer')).toBeNull();
  await flushSaves();
});

it('el descanso se minimiza a una píldora y vuelve a expandirse', async () => {
  render(<WorkoutScreen />);
  fireEvent.press(screen.getByLabelText(`Completar ${PRESS}, serie 1`));
  expect(screen.getByTestId('rest-ring')).toBeOnTheScreen();

  fireEvent.press(screen.getByLabelText('Minimizar temporizador'));
  expect(screen.queryByTestId('rest-timer')).toBeNull();
  expect(screen.getByTestId('rest-timer-pill')).toBeOnTheScreen();
  expect(screen.getByText('2:00')).toBeOnTheScreen();
  act(() => { jest.advanceTimersByTime(5_000); });
  expect(screen.getByText('1:55')).toBeOnTheScreen();

  fireEvent.press(screen.getByTestId('rest-timer-pill'));
  expect(screen.getByTestId('rest-timer')).toBeOnTheScreen();
  await flushSaves();
});

it('la columna Anterior muestra kg×reps de la última sesión por número de serie', () => {
  render(<WorkoutScreen />);
  // Press: 8 reps con 40 kg en las tres series de la semana pasada.
  expect(screen.getByLabelText(`${PRESS}, serie 1: sesión anterior 40 por 8`)).toBeOnTheScreen();
  expect(screen.getByLabelText(`${PRESS}, serie 3: sesión anterior 40 por 8`)).toBeOnTheScreen();

  // Vuelos nunca se hizo: sin dato.
  fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  expect(screen.getAllByLabelText(/sin sesión anterior/).length).toBe(2);
});

it('navega entre ejercicios con Anterior/Siguiente y desde la lista', () => {
  render(<WorkoutScreen />);
  expect(screen.getByLabelText(`Peso en kg, ${PRESS}, serie 1`)).toBeOnTheScreen();
  expect(screen.queryByLabelText('Peso en kg, Jalón al pecho, serie 1')).toBeNull();
  expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled();

  fireEvent.press(screen.getByRole('button', { name: 'Siguiente' }));
  expect(screen.getByLabelText('Peso en kg, Jalón al pecho, serie 1')).toBeOnTheScreen();
  expect(screen.queryByLabelText(`Peso en kg, ${PRESS}, serie 1`)).toBeNull();

  fireEvent.press(screen.getByLabelText('Ver todos los ejercicios'));
  fireEvent.press(screen.getByLabelText(/^Elegir Vuelos laterales/));
  expect(screen.getByLabelText('Peso en kg, Vuelos laterales, serie 1')).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Siguiente' })).toBeDisabled();
});

it('los interruptores del encabezado actualizan los ajustes del dispositivo', () => {
  useSettingsStore.getState().updateSettings({ keepScreenOn: true, voiceCues: false, restVibration: true });
  render(<WorkoutScreen />);

  fireEvent.press(screen.getByLabelText('Mantener pantalla encendida'));
  fireEvent.press(screen.getByLabelText('Avisos por voz'));
  fireEvent.press(screen.getByLabelText('Vibración al terminar el descanso'));

  expect(useSettingsStore.getState()).toMatchObject({ keepScreenOn: false, voiceCues: true, restVibration: false });
  expect(screen.getByLabelText('Avisos por voz')).toHaveProp('accessibilityState', { checked: true });
  useSettingsStore.getState().updateSettings({ keepScreenOn: true, voiceCues: false, restVibration: true });
});

it('el botón Finalizar del encabezado pide confirmación igual que el del pie', () => {
  render(<WorkoutScreen />);
  fireEvent.press(screen.getByLabelText('Finalizar y guardar el entrenamiento'));
  expect(screen.getByText('¿Finalizar entrenamiento?')).toBeOnTheScreen();
});

it('agrega una serie duplicando la última y elimina series', async () => {
  render(<WorkoutScreen />);
  fireEvent.changeText(screen.getByLabelText(`Peso en kg, ${PRESS}, serie 3`), '47,5');

  fireEvent.press(screen.getAllByText('Agregar serie')[0]!);
  expect(pressSets()).toHaveLength(4);
  expect(screen.getByLabelText(`Peso en kg, ${PRESS}, serie 4`).props.value).toBe('47.5');

  // Eliminar vive en la hoja "Tipo de serie" (se abre tocando la insignia), como en v0 no hay columna de borrado.
  fireEvent.press(screen.getByLabelText(`${PRESS}, serie 2: Serie normal. Tocar para cambiar el tipo o eliminarla`));
  fireEvent.press(screen.getByText('Eliminar serie'));
  expect(pressSets().map((s) => s.setNumber)).toEqual([1, 2, 3]);
  expect(screen.queryByLabelText(`Peso en kg, ${PRESS}, serie 4`)).toBeNull();
  await flushSaves();
});

it('al finalizar con series pendientes pide confirmación y muestra el resumen', async () => {
  render(<WorkoutScreen />);
  fireEvent.changeText(screen.getByLabelText(`Peso en kg, ${PRESS}, serie 1`), '45');
  fireEvent.press(screen.getByLabelText(`Completar ${PRESS}, serie 1`));
  fireEvent.press(screen.getByLabelText(`Completar ${PRESS}, serie 2`));
  act(() => { jest.advanceTimersByTime(30 * 60_000); });

  fireEvent.press(screen.getByLabelText('Finalizar y guardar el entrenamiento'));
  expect(screen.getByText('¿Finalizar entrenamiento?')).toBeOnTheScreen();
  expect(screen.getByText(/Tenés 6 series sin marcar/)).toBeOnTheScreen();

  // "Finalizar" está también en el encabezado: el del diálogo es el último del árbol.
  fireEvent.press(screen.getAllByText('Finalizar').at(-1)!);

  expect(await screen.findByText('¡Sesión completada!')).toBeOnTheScreen();
  expect(screen.getByText('¡Racha: 1 día!')).toBeOnTheScreen();
  // 45 kg > 40 kg previos: récord de peso en el press.
  expect(screen.getByText('¡Nuevo PR!')).toBeOnTheScreen();
  expect(screen.getByText('Mayor peso · 1RM estimado')).toBeOnTheScreen();
  // 2 series completadas: 45×6 + 42.5×6 = 525 kg en 30 minutos.
  expect(screen.getByText('525 kg')).toBeOnTheScreen();
  expect(screen.getByText('30 min')).toBeOnTheScreen();
  expect(screen.getByText('2')).toBeOnTheScreen();
  expect(store().activeWorkout).toBeNull();
  expect(await repos.workouts.getActiveWorkout(USER)).toBeNull();

  fireEvent.press(screen.getByText('Ver en historial'));
  expect(router.replace).toHaveBeenCalledWith('/history');
});

it('finaliza sin confirmación si todas las series están marcadas', async () => {
  // Deja una sola serie en la sesión para completarla.
  const workout = store().activeWorkout;
  const keep = workout?.exercises[0]?.sets[0]?.id ?? '';
  for (const ex of workout?.exercises ?? []) {
    for (const set of ex.sets) if (set.id !== keep) await store().removeSet(set.id);
  }
  render(<WorkoutScreen />);
  fireEvent.press(screen.getByLabelText(`Completar ${PRESS}, serie 1`));

  fireEvent.press(screen.getByLabelText('Finalizar y guardar el entrenamiento'));

  expect(screen.queryByText('¿Finalizar entrenamiento?')).toBeNull();
  expect(await screen.findByText('¡Sesión completada!')).toBeOnTheScreen();
});

it('descartar pide confirmación, borra la sesión y vuelve al inicio', async () => {
  render(<WorkoutScreen />);

  fireEvent.press(screen.getByLabelText('Opciones del entrenamiento'));
  expect(screen.getByText('¿Descartar entrenamiento?')).toBeOnTheScreen();
  fireEvent.press(screen.getByText('Cancelar'));
  expect(screen.queryByText('¿Descartar entrenamiento?')).toBeNull();
  expect(store().activeWorkout).not.toBeNull();

  fireEvent.press(screen.getByLabelText('Opciones del entrenamiento'));
  fireEvent.press(screen.getByText('Descartar'));

  await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  expect(store().activeWorkout).toBeNull();
  expect(await repos.workouts.getActiveWorkout(USER)).toBeNull();
});

it('descartar con autoguardado y descanso en curso no lee null ni deja errores', async () => {
  const consoleError = jest.spyOn(console, 'error').mockImplementation(() => undefined);
  const unhandled = jest.fn();
  process.on('unhandledRejection', unhandled);
  try {
    render(<WorkoutScreen />);
    fireEvent.changeText(screen.getByLabelText(`Peso en kg, ${PRESS}, serie 1`), '50'); // autoguardado en vuelo
    fireEvent.press(screen.getByLabelText(`Completar ${PRESS}, serie 1`)); // arranca descanso + aviso
    expect(screen.getByTestId('rest-timer')).toBeOnTheScreen();
    jest.mocked(getRestNotifier().cancel).mockClear();

    fireEvent.press(screen.getByLabelText('Opciones del entrenamiento'));
    fireEvent.press(screen.getByText('Descartar'));
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    await act(async () => { await Promise.resolve(); });

    expect(store().activeWorkout).toBeNull();
    expect(store().error).toBeNull();
    expect(store().restTimer.status).toBe('idle');
    expect(getRestNotifier().cancel).toHaveBeenCalled();
    expect(screen.queryByLabelText('Finalizar y guardar el entrenamiento')).toBeNull(); // la vista de salida no muestra la sesión
    expect(screen.queryByText('No hay una sesión en curso')).toBeNull(); // ni parpadea el estado vacío
    expect(await repos.workouts.getActiveWorkout(USER)).toBeNull();
    expect(consoleError).not.toHaveBeenCalled();
    expect(unhandled).not.toHaveBeenCalled();
  } finally {
    process.off('unhandledRejection', unhandled);
    consoleError.mockRestore();
  }
});

it('descartar no escribe un autoguardado rezagado sobre la sesión borrada', async () => {
  const save = jest.spyOn(repos.workouts, 'saveWorkout');
  void store().updateSet(pressSets()[0]?.id ?? '', { weightKg: 50 }); // escritura en vuelo
  void store().updateSet(pressSets()[0]?.id ?? '', { weightKg: 55 }); // pendiente (se agruparía)

  await store().discardWorkout();

  expect(save).toHaveBeenCalledTimes(1); // solo la que ya estaba en vuelo
  expect(await repos.workouts.getActiveWorkout(USER)).toBeNull();
});

it('desde el menú del ejercicio se puede bajar y reemplazar (máquina ocupada)', async () => {
  render(<WorkoutScreen />);
  const order = () => store().activeWorkout?.exercises.map((e) => e.exercise.name);

  fireEvent.press(screen.getByLabelText(`Opciones de ${PRESS}`));
  expect(screen.getByLabelText('Subir')).toBeDisabled();
  fireEvent.press(screen.getByLabelText('Bajar'));
  expect(order()).toEqual(['Jalón al pecho', PRESS, 'Vuelos laterales']);

  fireEvent.press(screen.getByLabelText(`Opciones de ${PRESS}`));
  fireEvent.press(screen.getByLabelText('Reemplazar ejercicio'));
  fireEvent.press(await screen.findByLabelText('Reemplazar por Press inclinado con barra'));

  await waitFor(() => expect(order()).toEqual(['Jalón al pecho', 'Press inclinado con barra', 'Vuelos laterales']));
  await flushSaves();
});

it('la insignia de la serie pasa a trofeo cuando bate un récord y se puede escribir una nota', async () => {
  render(<WorkoutScreen />);
  await waitFor(() => expect(screen.queryByLabelText(/serie 1: Serie normal/)).toBeOnTheScreen());

  fireEvent.changeText(screen.getByLabelText(`Peso en kg, ${PRESS}, serie 1`), '45'); // > 40 kg previos
  fireEvent.press(screen.getByLabelText(`Completar ${PRESS}, serie 1`));
  expect(await screen.findByLabelText(`${PRESS}, serie 1: Serie normal, nuevo récord. Tocar para cambiar el tipo o eliminarla`)).toBeOnTheScreen();

  fireEvent.press(screen.getByText('Agregar nota'));
  expect(screen.getByLabelText('Nota del ejercicio')).toBeOnTheScreen();
  await flushSaves();
});
