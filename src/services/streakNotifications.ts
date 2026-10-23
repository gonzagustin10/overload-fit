import { Platform } from 'react-native';

import { createLogger } from '../utils/logger';
import { streakReminderDate, type StreakInfo } from '../utils/streak';
import { loadNotifications, type NotificationsApi } from './restNotifications';

const log = createLogger('notif');

/** Identificador fijo: hay un solo aviso de racha y se reemplaza aunque la app se haya cerrado. */
const NOTIFICATION_ID = 'streak-at-risk';
const CHANNEL_ID = 'streaks';

let channelReady: Promise<void> | null = null;

function ensureChannel(api: NotificationsApi): Promise<void> {
  channelReady ??= (async () => {
    if (Platform.OS !== 'android') return;
    await api.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Rachas',
      importance: api.AndroidImportance.DEFAULT,
    });
  })().catch((error: unknown) => {
    channelReady = null;
    throw error;
  });
  return channelReady;
}

/**
 * Programa (o cancela) el aviso de "tu racha está en riesgo" para el último día en que se puede
 * entrenar sin perderla. No pide permiso: si el usuario no lo dio (al entrenar se pide), no avisa.
 */
export async function syncStreakReminder(
  streak: StreakInfo,
  enabled: boolean,
  { now = new Date(), loadApi = loadNotifications }: { now?: Date; loadApi?: () => Promise<NotificationsApi | null> } = {},
): Promise<void> {
  try {
    const api = await loadApi();
    if (!api) return;
    await api.cancelScheduledNotificationAsync(NOTIFICATION_ID);

    const at = enabled ? streakReminderDate(streak, now) : null;
    if (!at || !(await api.getPermissionsAsync()).granted) return;

    await ensureChannel(api);
    await api.scheduleNotificationAsync({
      identifier: NOTIFICATION_ID,
      content: {
        title: 'Tu racha está en riesgo 🔥',
        body: 'Hoy es el último día para mantenerla: entrená aunque sea un rato.',
      },
      trigger: { type: api.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL_ID },
    });
    log.debug(`Aviso de racha programado para ${at.toISOString()}`);
  } catch (error) {
    // Un aviso que no se pudo programar nunca debe afectar al resto de la app.
    log.warn('No se pudo programar el aviso de racha:', error);
  }
}
