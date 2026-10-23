import { Platform } from 'react-native';

import { createLogger } from '../utils/logger';
import { loadNotifications, type NotificationsApi } from './restNotifications';

const log = createLogger('notif');
const CHANNEL_ID = 'workout';

/** Avisos de sesión abierta sin actividad: a los 15 y a los 60 minutos. */
const INACTIVITY = [
  {
    id: 'workout-inactive-15',
    seconds: 15 * 60,
    title: 'Entrenamiento en progreso',
    body: 'Tenés un entrenamiento abierto. ¿Seguís entrenando?',
  },
  {
    id: 'workout-inactive-60',
    seconds: 60 * 60,
    title: 'Entrenamiento en progreso',
    body: 'Tu entrenamiento sigue abierto: terminalo para guardar tu progreso.',
  },
] as const;

const REMINDER_ID = (day: number) => `workout-reminder-${day}`;
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6] as const;

type LoadApi = () => Promise<NotificationsApi | null>;

let channelReady: Promise<void> | null = null;

function ensureChannel(api: NotificationsApi): Promise<void> {
  channelReady ??= (async () => {
    if (Platform.OS !== 'android') return;
    await api.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'Entrenamiento',
      importance: api.AndroidImportance.DEFAULT,
    });
  })().catch((error: unknown) => {
    channelReady = null;
    throw error;
  });
  return channelReady;
}

/** Corre la tarea con la API si está disponible y hay permiso; los errores solo se registran. */
async function withApi(loadApi: LoadApi, task: (api: NotificationsApi) => Promise<void>, what: string) {
  try {
    const api = await loadApi();
    if (api) await task(api);
  } catch (error) {
    log.warn(`No se pudo actualizar ${what}:`, error);
  }
}

const granted = async (api: NotificationsApi) => (await api.getPermissionsAsync()).granted;

/**
 * Reprograma los avisos de "¿seguís entrenando?" desde ahora: se llama al empezar la sesión y
 * cada vez que se completa una serie. Con `enabled` en false solo los cancela.
 */
export function rescheduleInactivityReminders(enabled: boolean, loadApi: LoadApi = loadNotifications): Promise<void> {
  return withApi(
    loadApi,
    async (api) => {
      await Promise.all(INACTIVITY.map((n) => api.cancelScheduledNotificationAsync(n.id)));
      if (!enabled || !(await granted(api))) return;
      await ensureChannel(api);
      for (const n of INACTIVITY) {
        await api.scheduleNotificationAsync({
          identifier: n.id,
          content: { title: n.title, body: n.body },
          trigger: { type: api.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: n.seconds, channelId: CHANNEL_ID },
        });
      }
    },
    'los avisos de sesión abierta',
  );
}

/** Al terminar o descartar la sesión. */
export function cancelInactivityReminders(loadApi: LoadApi = loadNotifications): Promise<void> {
  return withApi(
    loadApi,
    async (api) => {
      await Promise.all(INACTIVITY.map((n) => api.cancelScheduledNotificationAsync(n.id)));
    },
    'los avisos de sesión abierta',
  );
}

/** Lunes = 0 … domingo = 6 → día de expo-notifications (domingo = 1 … sábado = 7). */
export const toNotificationWeekday = (day: number): number => ((day + 1) % 7) + 1;

/**
 * Recordatorios semanales de entrenamiento: uno por día elegido, a la hora elegida.
 * Reemplaza los anteriores. No pide permiso (se pide al activarlos desde Ajustes).
 */
export function syncWorkoutReminders(
  days: readonly number[],
  minutesOfDay: number,
  loadApi: LoadApi = loadNotifications,
): Promise<void> {
  return withApi(
    loadApi,
    async (api) => {
      await Promise.all(ALL_DAYS.map((day) => api.cancelScheduledNotificationAsync(REMINDER_ID(day))));
      if (days.length === 0 || !(await granted(api))) return;
      await ensureChannel(api);
      for (const day of new Set(days)) {
        await api.scheduleNotificationAsync({
          identifier: REMINDER_ID(day),
          content: { title: 'Hoy toca entrenar 💪', body: 'Abrí Overload Fit y arrancá tu sesión.' },
          trigger: {
            type: api.SchedulableTriggerInputTypes.WEEKLY,
            weekday: toNotificationWeekday(day),
            hour: Math.floor(minutesOfDay / 60),
            minute: minutesOfDay % 60,
            channelId: CHANNEL_ID,
          },
        });
      }
      log.info(`Recordatorios: ${days.length} días a las ${Math.floor(minutesOfDay / 60)}:${String(minutesOfDay % 60).padStart(2, '0')}`);
    },
    'los recordatorios de entrenamiento',
  );
}
