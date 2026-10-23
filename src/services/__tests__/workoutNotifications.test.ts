import type { NotificationsApi } from '../restNotifications';
import {
  cancelInactivityReminders,
  rescheduleInactivityReminders,
  syncWorkoutReminders,
  toNotificationWeekday,
} from '../workoutNotifications';

jest.mock('react-native', () => ({ Platform: { OS: 'android' } }));
jest.mock('expo', () => ({ isRunningInExpoGo: () => false }));

function fakeApi(granted = true) {
  return {
    cancelScheduledNotificationAsync: jest.fn(async (_id: string) => undefined),
    scheduleNotificationAsync: jest.fn(async (_request: { identifier: string; trigger: unknown }) => 'id'),
    getPermissionsAsync: jest.fn(async () => ({ granted })),
    setNotificationChannelAsync: jest.fn(async () => null),
    AndroidImportance: { DEFAULT: 3 },
    SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval', WEEKLY: 'weekly' },
  };
}
const asApi = (api: ReturnType<typeof fakeApi>) => async () => api as unknown as NotificationsApi;

describe('avisos de sesión abierta', () => {
  it('reprograma los de 15 y 60 minutos', async () => {
    const api = fakeApi();
    await rescheduleInactivityReminders(true, asApi(api));
    expect(api.cancelScheduledNotificationAsync.mock.calls.map(([id]) => id)).toEqual([
      'workout-inactive-15',
      'workout-inactive-60',
    ]);
    expect(api.scheduleNotificationAsync.mock.calls.map(([r]) => [r.identifier, r.trigger])).toEqual([
      ['workout-inactive-15', { type: 'timeInterval', seconds: 900, channelId: 'workout' }],
      ['workout-inactive-60', { type: 'timeInterval', seconds: 3600, channelId: 'workout' }],
    ]);
  });

  it('desactivados o al terminar la sesión, solo se cancelan', async () => {
    const api = fakeApi();
    await rescheduleInactivityReminders(false, asApi(api));
    await cancelInactivityReminders(asApi(api));
    expect(api.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(4);
  });
});

describe('recordatorios semanales', () => {
  it('convierte lunes = 0 … domingo = 6 al formato de expo (domingo = 1)', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(toNotificationWeekday)).toEqual([2, 3, 4, 5, 6, 7, 1]);
  });

  it('cancela todos los días y programa solo los elegidos, a la hora elegida', async () => {
    const api = fakeApi();
    await syncWorkoutReminders([0, 2, 4], 18 * 60 + 30, asApi(api));

    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(7);
    expect(api.scheduleNotificationAsync.mock.calls.map(([r]) => r.trigger)).toEqual([
      { type: 'weekly', weekday: 2, hour: 18, minute: 30, channelId: 'workout' },
      { type: 'weekly', weekday: 4, hour: 18, minute: 30, channelId: 'workout' },
      { type: 'weekly', weekday: 6, hour: 18, minute: 30, channelId: 'workout' },
    ]);
  });

  it('sin permiso no programa nada', async () => {
    const api = fakeApi(false);
    await syncWorkoutReminders([0], 600, asApi(api));
    expect(api.scheduleNotificationAsync).not.toHaveBeenCalled();
  });
});
