import { act, renderHook } from '@testing-library/react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { Vibration } from 'react-native';

import { DEFAULT_DEVICE_SETTINGS, useSettingsStore } from '../../store/useSettingsStore';
import { useWorkoutStore, type ActiveWorkout } from '../../store/useWorkoutStore';
import { useWorkoutCues } from '../useWorkoutCues';

const workout = {
  id: 'w',
  splitDayId: null,
  splitDayName: 'Torso A',
  startedAt: '2026-10-23T10:00:00.000Z',
  notes: null,
  exercises: [
    {
      exercise: { name: 'Jalón al pecho' },
      sets: [
        { setNumber: 1, weightKg: 50, reps: 10, isCompleted: true, setType: 'normal' },
        { setNumber: 2, weightKg: 50, reps: 10, isCompleted: false, setType: 'normal' },
      ],
    },
  ],
} as unknown as ActiveWorkout;

const flush = () => act(async () => Promise.resolve());

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => undefined);
  useSettingsStore.setState({ ...DEFAULT_DEVICE_SETTINGS });
  useWorkoutStore.setState({ ...useWorkoutStore.getInitialState(), activeWorkout: workout });
});

afterEach(() => useWorkoutStore.setState(useWorkoutStore.getInitialState()));

describe('useWorkoutCues', () => {
  it('mantiene la pantalla encendida mientras hay sesión, si está activado', () => {
    const { unmount } = renderHook(() => useWorkoutCues(true));
    expect(activateKeepAwakeAsync).toHaveBeenCalledWith('workout-session');
    unmount();
    expect(deactivateKeepAwake).toHaveBeenCalledWith('workout-session');
  });

  it('con la pantalla siempre encendida desactivada no la bloquea', () => {
    useSettingsStore.setState({ keepScreenOn: false });
    renderHook(() => useWorkoutCues(true));
    expect(activateKeepAwakeAsync).not.toHaveBeenCalled();
  });

  it('al terminar el descanso vibra y, con voz activada, anuncia la próxima serie', async () => {
    useSettingsStore.setState({ voiceCues: true });
    renderHook(() => useWorkoutCues(true));

    act(() => useWorkoutStore.setState({ restCompletedAt: Date.now() }));
    await flush();

    expect(Vibration.vibrate).toHaveBeenCalled();
    expect(Speech.speak).toHaveBeenCalledWith(
      'Fin del descanso. Siguiente: Jalón al pecho, serie 2, 50 kilos por 10.',
      expect.objectContaining({ language: 'es' }),
    );
  });

  it('anuncia el inicio del descanso con su duración', async () => {
    useSettingsStore.setState({ voiceCues: true });
    renderHook(() => useWorkoutCues(true));

    act(() =>
      useWorkoutStore.setState({
        restTimer: { status: 'running', exerciseId: null, totalSeconds: 90, remainingSeconds: 90, endsAt: Date.now() + 90_000 },
      }),
    );
    await flush();

    expect(Speech.speak).toHaveBeenCalledWith('Descanso de 1 minuto 30.', expect.anything());
  });

  it('sin voz ni vibración no hace nada al terminar el descanso', async () => {
    useSettingsStore.setState({ restVibration: false, voiceCues: false });
    renderHook(() => useWorkoutCues(true));

    act(() => useWorkoutStore.setState({ restCompletedAt: Date.now() }));
    await flush();

    expect(Vibration.vibrate).not.toHaveBeenCalled();
    expect(Speech.speak).not.toHaveBeenCalled();
  });
});
