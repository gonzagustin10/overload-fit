import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

const CHANNEL_ID = 'rest-timer';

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

let configured: Promise<boolean> | null = null;

/** Handler de primer plano, canal de Android y permisos. Se hace una sola vez, a demanda. */
function ensureConfigured(): Promise<boolean> {
  configured ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: false,
        shouldShowList: false,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: 'Temporizador de descanso',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 400, 200, 400],
        sound: 'default',
      });
    }

    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  })().catch(() => {
    configured = null; // permite reintentar más adelante
    return false;
  });
  return configured;
}

/** Pide el permiso de notificaciones por adelantado (ej. al iniciar un entrenamiento). */
export const prepareRestNotifications = (): Promise<boolean> => ensureConfigured();

/**
 * Crea un notifier cuyas operaciones se ejecutan en orden: una cancelación que llega
 * mientras se está programando espera a que termine y cancela la recién creada.
 */
export function createRestNotifier(api: typeof Notifications = Notifications, configure = ensureConfigured): RestNotifier {
  let scheduledId: string | null = null;
  let queue: Promise<void> = Promise.resolve();

  const enqueue = (task: () => Promise<void>): Promise<void> => {
    // Los errores del sistema de notificaciones nunca deben romper el entrenamiento.
    queue = queue.then(task).catch(() => undefined);
    return queue;
  };

  const cancelCurrent = async (): Promise<void> => {
    if (scheduledId === null) return;
    const id = scheduledId;
    scheduledId = null;
    await api.cancelScheduledNotificationAsync(id);
  };

  return {
    schedule: (seconds, exerciseName) =>
      enqueue(async () => {
        await cancelCurrent();
        if (seconds <= 0 || !(await configure())) return;
        scheduledId = await api.scheduleNotificationAsync({
          content: {
            title: '¡Descanso terminado!',
            body: exerciseName ? `Siguiente serie de ${exerciseName}` : 'Hora de la siguiente serie',
            sound: 'default',
            vibrate: [0, 400, 200, 400],
            priority: Notifications.AndroidNotificationPriority.HIGH,
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: Math.max(1, Math.round(seconds)),
            channelId: CHANNEL_ID,
          },
        });
      }),
    cancel: () => enqueue(cancelCurrent),
  };
}

let defaultNotifier: RestNotifier | null = null;

export function getRestNotifier(): RestNotifier {
  defaultNotifier ??= createRestNotifier();
  return defaultNotifier;
}
