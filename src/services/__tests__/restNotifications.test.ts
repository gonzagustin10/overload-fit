import type * as NotificationsModule from 'expo-notifications';

jest.mock('expo-notifications', () => ({
  AndroidImportance: { HIGH: 4 },
  AndroidNotificationPriority: { HIGH: 'high' },
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
}));

// jest.setup.ts mockea este módulo para el resto de los tests; acá se prueba el real.
const { createRestNotifier } = jest.requireActual<typeof import('../restNotifications')>('../restNotifications');

function createFakeApi() {
  let next = 1;
  const api = {
    scheduleNotificationAsync: jest.fn(async () => `notif-${next++}`),
    cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  };
  return { api, typed: api as unknown as typeof NotificationsModule };
}

describe('createRestNotifier', () => {
  it('programa el aviso para el fin del descanso', async () => {
    const { api, typed } = createFakeApi();
    const notifier = createRestNotifier(typed, async () => true);

    await notifier.schedule(89.6, 'Press inclinado con mancuernas');

    expect(api.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: expect.objectContaining({
        title: '¡Descanso terminado!',
        body: 'Siguiente serie de Press inclinado con mancuernas',
      }),
      trigger: { type: 'timeInterval', seconds: 90, channelId: 'rest-timer' },
    });
  });

  it('reprogramar cancela el aviso anterior', async () => {
    const { api, typed } = createFakeApi();
    const notifier = createRestNotifier(typed, async () => true);

    await notifier.schedule(90, null);
    await notifier.schedule(120, null);

    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('una cancelación inmediata espera a que termine la programación y la cancela', async () => {
    const { api, typed } = createFakeApi();
    const notifier = createRestNotifier(typed, async () => true);

    void notifier.schedule(90, null); // sin await: el usuario omite el descanso al instante
    await notifier.cancel();

    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
  });

  it('cancelar sin aviso programado no hace nada', async () => {
    const { api, typed } = createFakeApi();
    await createRestNotifier(typed, async () => true).cancel();
    expect(api.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('sin permiso no programa nada', async () => {
    const { api, typed } = createFakeApi();
    await createRestNotifier(typed, async () => false).schedule(90, null);
    expect(api.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('los errores del sistema de notificaciones no se propagan', async () => {
    const { api, typed } = createFakeApi();
    api.scheduleNotificationAsync.mockRejectedValueOnce(new Error('sin permisos'));
    const notifier = createRestNotifier(typed, async () => true);

    await expect(notifier.schedule(90, null)).resolves.toBeUndefined();
    await notifier.schedule(60, null);
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });
});
