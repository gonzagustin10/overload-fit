import { isRunningInExpoGo } from 'expo';
import type * as NotificationsModule from 'expo-notifications';
import { Platform } from 'react-native';

import { createLogger } from '../utils/logger';

const CHANNEL_ID = 'rest-timer';
const log = createLogger('notif');

export type NotificationsApi = typeof NotificationsModule;

/**
 * Notificación local del fin del descanso, para que avise aunque la app esté minimizada
 * o el teléfono bloqueado. Con la app en primer plano no se muestra: ahí avisan el banner
 * y la vibración de la pantalla de entrenamiento.
 */
export interface RestNotifier {
  /** Programa (o reprograma) el aviso para dentro de `seconds`. Reemplaza al anterior. */
  schedule: (seconds: number, exerciseName: string | null) => Promise<void>;
  /** Cancela el aviso pendiente, si hay uno. */
  cancel: () => Promise<void>;
}

let apiPromise: Promise<NotificationsApi | null> | null = null;

/**
 * Carga expo-notifications de forma diferida. En Expo Go para Android el módulo lanza un
 * error apenas se importa (desde el SDK 53), y eso tiraba abajo toda la app: ahí no se
 * carga y la app funciona sin notificaciones. En un development build o APK sí se carga.
 */
export function loadNotifications(): Promise<NotificationsApi | null> {
  apiPromise ??= (async () => {
    if (Platform.OS === 'android' && isRunningInExpoGo()) {
      log.warn('Expo Go: notificaciones del descanso deshabilitadas (usá el development build).');
      return null;
    }
    return import('expo-notifications');
  })().catch((error: unknown) => {
    log.warn('No se pudo cargar expo-notifications:', error);
    return null;
  });
  return apiPromise;
}

let configured: Promise<boolean> | null = null;

/** Handler de primer plano, canal de Android y permisos. Se hace una sola vez, a demanda. */
function ensureConfigured(api: NotificationsApi): Promise<boolean> {
  configured ??= (async () => {
    api.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: false,
        shouldShowList: false,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });

    if (Platform.OS === 'android') {
      await api.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Temporizador de descanso',
        importance: api.AndroidImportance.HIGH,
        vibrationPattern: [0, 400, 200, 400],
        sound: 'default',
      });
    }

    const current = await api.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) {
      log.warn('Permiso de notificaciones denegado (habilitarlo desde Ajustes del sistema).');
      return false;
    }
    const granted = (await api.requestPermissionsAsync()).granted;
    log.info(`Permiso de notificaciones ${granted ? 'concedido' : 'denegado'}`);
    return granted;
  })().catch((error: unknown) => {
    log.warn('No se pudieron configurar las notificaciones:', error);
    configured = null; // permite reintentar más adelante
    return false;
  });
  return configured;
}

/** Pide el permiso de notificaciones por adelantado (ej. al iniciar un entrenamiento). */
export async function prepareRestNotifications(): Promise<boolean> {
  const api = await loadNotifications();
  return api ? ensureConfigured(api) : false;
}

/**
 * Crea un notifier cuyas operaciones se ejecutan en orden: una cancelación que llega
 * mientras se está programando espera a que termine y cancela la recién creada.
 * Si las notificaciones no están disponibles (Expo Go, web), no hace nada.
 */
export function createRestNotifier(
  loadApi: () => Promise<NotificationsApi | null> = loadNotifications,
  configure: (api: NotificationsApi) => Promise<boolean> = ensureConfigured,
): RestNotifier {
  let scheduledId: string | null = null;
  let queue: Promise<void> = Promise.resolve();

  const enqueue = (task: (api: NotificationsApi) => Promise<void>): Promise<void> => {
    queue = queue
      .then(async () => {
        const api = await loadApi();
        if (api) await task(api);
      })
      // Los errores del sistema de notificaciones nunca deben romper el entrenamiento.
      .catch((error: unknown) => log.warn('Error de notificación:', error));
    return queue;
  };

  const cancelCurrent = async (api: NotificationsApi): Promise<void> => {
    if (!scheduledId) return;
    const id = scheduledId;
    scheduledId = null;
    try {
      await api.cancelScheduledNotificationAsync(id);
      log.debug(`Aviso cancelado (${id})`);
    } catch (error) {
      // Cancelar es best-effort: que falle no debe frenar un descarte ni una reprogramación.
      log.warn(`No se pudo cancelar el aviso (${id}):`, error);
    }
  };

  return {
    schedule: (seconds, exerciseName) =>
      enqueue(async (api) => {
        await cancelCurrent(api);
        if (seconds <= 0 || !(await configure(api))) return;
        scheduledId = await api.scheduleNotificationAsync({
          content: {
            title: '¡Descanso terminado!',
            body: exerciseName ? `Siguiente serie de ${exerciseName}` : 'Hora de la siguiente serie',
            sound: 'default',
            vibrate: [0, 400, 200, 400],
            priority: api.AndroidNotificationPriority.HIGH,
          },
          trigger: {
            type: api.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(1, Math.round(seconds)),
            channelId: CHANNEL_ID,
          },
        });
        log.debug(`Aviso programado en ${Math.round(seconds)} s (${scheduledId})`);
      }),
    cancel: () => enqueue(cancelCurrent),
  };
}

let defaultNotifier: RestNotifier | null = null;

export function getRestNotifier(): RestNotifier {
  defaultNotifier ??= createRestNotifier();
  return defaultNotifier;
}
