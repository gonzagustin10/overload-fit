import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import { BackHandler } from 'react-native';

import { RoutineWizard } from '../../components/routine/RoutineWizard';
import { useExerciseStore } from '../../store/useExerciseStore';
import { isDraftDirty, snapshotDraft, useRoutineStore, type RoutineDraft } from '../../store/useRoutineStore';
import type { SplitWithDays } from '../../types/types';

jest.setTimeout(20_000); // el primer render del asistente tarda por la carga de módulos

// Navegación falsa: guarda el listener de `beforeRemove` para dispararlo como lo haría el header.
type BeforeRemoveListener = (event: { preventDefault: () => void; data: { action: unknown } }) => void;
const mockNavigation: {
  listener: BeforeRemoveListener | null;
  addListener: jest.Mock;
  dispatch: jest.Mock;
  goBack: jest.Mock;
} = {
  listener: null,
  addListener: jest.fn((_name: string, cb: BeforeRemoveListener) => {
    mockNavigation.listener = cb;
    return () => {
      mockNavigation.listener = null;
    };
  }),
  dispatch: jest.fn(),
  goBack: jest.fn(),
};
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return {
    router: { back: jest.fn(), replace: jest.fn() },
    useNavigation: () => mockNavigation,
    useFocusEffect: (effect: () => void | (() => void)) => useEffect(effect, [effect]),
  };
});
jest.mock('../../db/repositories', () => ({ getRepositories: jest.fn() }));

const SPLIT_ID = '22222222-2222-4222-8222-222222222222';
const DAY_ID = '33333333-3333-4333-8333-333333333333';

const split = {
  id: SPLIT_ID,
  name: 'Mi rutina',
  template: 'custom',
  isActive: true,
  days: [
    {
      id: DAY_ID,
      name: 'Día 1',
      exercises: [
        { id: '44444444-4444-4444-8444-444444444444', exerciseId: '00000000-0000-4000-8000-000000000002', targetSets: 3, repRangeMin: 8, repRangeMax: 12, restSeconds: 90, weightIncrementKg: null, notes: null },
      ],
    },
  ],
} as unknown as SplitWithDays;

/** Dispara el "volver" del header: devuelve si la navegación fue frenada. */
const pressHeaderBack = () => {
  const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };
  act(() => mockNavigation.listener?.(event));
  return event;
};

const makeDirty = () => act(() => useRoutineStore.getState().renameDraftDay(DAY_ID, 'Día modificado'));

beforeEach(() => {
  jest.clearAllMocks();
  mockNavigation.listener = null;
  backHandlers.length = 0;
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
    const fn = handler as BackHandlerFn;
    backHandlers.push(fn);
    return { remove: () => void backHandlers.splice(backHandlers.indexOf(fn), 1) };
  });
  useRoutineStore.setState({ ...useRoutineStore.getInitialState(), allSplits: [split] });
  useExerciseStore.setState({ ...useExerciseStore.getInitialState(), loadCatalog: jest.fn(async () => undefined) });
});

/** Handlers de "hardwareBackPress" que registró la pantalla, como los vería Android. */
type BackHandlerFn = () => boolean | null | undefined;
const backHandlers: BackHandlerFn[] = [];
const pressAndroidBack = (): boolean => {
  let handled = false;
  act(() => {
    handled = [...backHandlers].reverse().some((handler) => handler());
  });
  return handled;
};
const pressDialogAction = async (label: string) =>
  fireEvent.press(within(await screen.findByRole('alert')).getByText(label));

async function renderEditWizard() {
  render(<RoutineWizard mode="edit" splitId={SPLIT_ID} />);
  await screen.findByDisplayValue('Día 1');
}

describe('isDraftDirty', () => {
  const draft = { name: 'A', template: 'custom', isActive: true, days: [] } as RoutineDraft;

  it('solo es true si hay borrador, punto de partida y el contenido cambió', () => {
    const baseline = snapshotDraft(draft);
    expect(isDraftDirty(null, baseline)).toBe(false);
    expect(isDraftDirty(draft, null)).toBe(false);
    expect(isDraftDirty({ ...draft }, baseline)).toBe(false);
    expect(isDraftDirty({ ...draft, name: 'B' }, baseline)).toBe(true);
  });
});

describe('RoutineWizard · cambios sin guardar', () => {
  it('sin cambios, volver no pregunta nada', async () => {
    await renderEditWizard();

    expect(pressHeaderBack().preventDefault).not.toHaveBeenCalled();
    expect(pressAndroidBack()).toBe(false);
    expect(screen.queryByText('¿Salir sin guardar?')).toBeNull();
  });

  it('con cambios, el header frena la salida y pregunta; "Continuar editando" se queda', async () => {
    await renderEditWizard();
    makeDirty();

    expect(pressHeaderBack().preventDefault).toHaveBeenCalled();
    expect(await screen.findByText('¿Salir sin guardar?')).toBeOnTheScreen();

    fireEvent.press(screen.getByText('Continuar editando'));

    expect(screen.queryByText('¿Salir sin guardar?')).toBeNull();
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
    expect(useRoutineStore.getState().routineDraft).not.toBeNull();
  });

  it('el botón físico de Android también se frena cuando hay cambios', async () => {
    await renderEditWizard();
    makeDirty();

    // Android llama al último handler registrado; true = "ya lo manejé, no cierres".
    expect(pressAndroidBack()).toBe(true);
    expect(await screen.findByText('¿Salir sin guardar?')).toBeOnTheScreen();
  });

  it('"Descartar cambios" descarta el borrador y ejecuta la navegación frenada', async () => {
    await renderEditWizard();
    makeDirty();
    pressHeaderBack();

    fireEvent.press(await screen.findByText('Descartar cambios'));

    expect(useRoutineStore.getState().routineDraft).toBeNull();
    expect(mockNavigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' });
  });

  it('"Guardar rutina" guarda y luego sale', async () => {
    const saved = split;
    const saveCurrentDraft = jest.fn(async () => {
      useRoutineStore.setState({ routineDraft: null });
      return saved;
    });
    useRoutineStore.setState({ saveCurrentDraft });
    await renderEditWizard();
    makeDirty();
    pressHeaderBack();

    await pressDialogAction('Guardar rutina');

    await waitFor(() => expect(saveCurrentDraft).toHaveBeenCalled());
    await waitFor(() => expect(mockNavigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' }));
  });

  it('si guardar falla (validación) no sale y se queda editando', async () => {
    await renderEditWizard();
    act(() => useRoutineStore.getState().renameDraftDay(DAY_ID, '   ')); // día sin nombre: inválido
    pressHeaderBack();

    await pressDialogAction('Guardar rutina');

    await act(async () => {}); // deja terminar el guardado fallido
    expect(screen.queryByText('¿Salir sin guardar?')).toBeNull();
    expect(screen.getByText('Todos los días necesitan un nombre.')).toBeOnTheScreen();
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
  });
});
