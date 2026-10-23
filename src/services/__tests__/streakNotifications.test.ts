import { computeStreak, streakReminderDate } from '../../utils/streak';
import type { NotificationsApi } from '../restNotifications';
import { syncStreakReminder } from '../streakNotifications';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo', () => ({ isRunningInExpoGo: () => false }));

function fakeApi(granted = true) {
  return {
    cancelScheduledNotificationAsync: jest.fn(async () => undefined),
    scheduleNotificationAsync: jest.fn(async () => 'id'),
    getPermissionsAsync: jest.fn(async () => ({ granted })),
    setNotificationChannelAsync: jest.fn(async () => null),
    AndroidImportance: { DEFAULT: 3 },
    SchedulableTriggerInputTypes: { DATE: 'date' },
  };
}
const asApi = (api: ReturnType<typeof fakeApi>) => async () => api as unknown as NotificationsApi;

// Entrenó el martes 20; hoy es miércoles 21 (descanso). Último día para no perderla: viernes 23.
const streak = computeStreak(['2026-10-20'], '2026-10-21');
const now = new Date(2026, 9, 21, 12);

describe('streakReminderDate', () => {
  it('es el día límite a las 20 h', () => {
    expect(streakReminderDate(streak, now)).toEqual(new Date(2026, 9, 23, 20));
  });

  it('si ya pasó la hora o no hay racha, no hay aviso', () => {
    expect(streakReminderDate(streak, new Date(2026, 9, 23, 21))).toBeNull();
    expect(streakReminderDate(computeStreak([], '2026-10-21'), now)).toBeNull();
  });
});

describe('syncStreakReminder', () => {
  it('reemplaza el aviso anterior y programa uno nuevo con identificador fijo', async () => {
    const api = fakeApi();
    await syncStreakReminder(streak, true, { now, loadApi: asApi(api) });

    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledWith('streak-at-risk');
    expect(api.scheduleNotificationAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        identifier: 'streak-at-risk',
        trigger: { type: 'date', date: new Date(2026, 9, 23, 20), channelId: 'streaks' },
      }),
    );
  });

  it('desactivado o sin permiso, solo cancela', async () => {
    const disabled = fakeApi();
    await syncStreakReminder(streak, false, { now, loadApi: asApi(disabled) });
    expect(disabled.cancelScheduledNotificationAsync).toHaveBeenCalled();
    expect(disabled.scheduleNotificationAsync).not.toHaveBeenCalled();

    const noPermission = fakeApi(false);
    await syncStreakReminder(streak, true, { now, loadApi: asApi(noPermission) });
    expect(noPermission.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('un error del sistema de notificaciones no se propaga', async () => {
    const api = fakeApi();
    api.scheduleNotificationAsync.mockRejectedValueOnce(new Error('boom'));
    await expect(syncStreakReminder(streak, true, { now, loadApi: asApi(api) })).resolves.toBeUndefined();
  });
});
