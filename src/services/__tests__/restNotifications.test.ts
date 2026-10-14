import type { NotificationsApi } from '../restNotifications';

// jest.setup.ts mockea este módulo para el resto de los tests; acá se prueba el real.
const { createRestNotifier } = jest.requireActual<typeof import('../restNotifications')>('../restNotifications');

function createFakeApi() {
  let next = 1;
  const api = {
    AndroidImportance: { HIGH: 4 },
    AndroidNotificationPriority: { HIGH: 'high' },
    SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval' },
    scheduleNotificationAsync: jest.fn(async () => `notif-${next++}`),
    cancelScheduledNotificationAsync: jest.fn(async () => undefined),
  };
  const typed = api as unknown as NotificationsApi;
  return { api, load: async () => typed };
}

const granted = async () => true;

describe('createRestNotifier', () => {
  it('programa el aviso para el fin del descanso', async () => {
    const { api, load } = createFakeApi();
    const notifier = createRestNotifier(load, granted);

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
    const { api, load } = createFakeApi();
    const notifier = createRestNotifier(load, granted);

    await notifier.schedule(90, null);
    await notifier.schedule(120, null);

    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('una cancelación inmediata espera a que termine la programación y la cancela', async () => {
    const { api, load } = createFakeApi();
    const notifier = createRestNotifier(load, granted);

    void notifier.schedule(90, null); // sin await: el usuario omite el descanso al instante
    await notifier.cancel();

    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledWith('notif-1');
  });

  it('cancelar sin aviso programado no hace nada', async () => {
    const { api, load } = createFakeApi();
    await createRestNotifier(load, granted).cancel();
    expect(api.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  it('si cancelar falla no se propaga y se puede volver a programar', async () => {
    const { api, load } = createFakeApi();
    api.cancelScheduledNotificationAsync.mockRejectedValueOnce(new Error('boom'));
    const notifier = createRestNotifier(load, granted);

    await notifier.schedule(90, null);
    await expect(notifier.cancel()).resolves.toBeUndefined();
    await notifier.cancel(); // el id ya se olvidó: no vuelve a intentar cancelar
    await notifier.schedule(60, null);

    expect(api.cancelScheduledNotificationAsync).toHaveBeenCalledTimes(1);
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });

  it('sin permiso no programa nada', async () => {
    const { api, load } = createFakeApi();
    await createRestNotifier(load, async () => false).schedule(90, null);
    expect(api.scheduleNotificationAsync).not.toHaveBeenCalled();
  });

  it('sin módulo de notificaciones (Expo Go / web) no hace nada ni falla', async () => {
    const notifier = createRestNotifier(async () => null, granted);
    await expect(notifier.schedule(90, null)).resolves.toBeUndefined();
    await expect(notifier.cancel()).resolves.toBeUndefined();
  });

  it('los errores del sistema de notificaciones no se propagan', async () => {
    const { api, load } = createFakeApi();
    api.scheduleNotificationAsync.mockRejectedValueOnce(new Error('sin permisos'));
    const notifier = createRestNotifier(load, granted);

    await expect(notifier.schedule(90, null)).resolves.toBeUndefined();
    await notifier.schedule(60, null);
    expect(api.scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  });
});
