/**
 * Logs con etiqueta para depurar en el dispositivo. En desarrollo aparecen en la terminal
 * de `npx expo start` y en la Console de React Native DevTools; en un APK de release van
 * a logcat (`adb logcat`).
 *
 * - debug: solo en desarrollo (detalle fino: cada push/pull, cada notificación).
 * - info / warn / error: siempre.
 * En los tests no imprime nada, para no ensuciar la salida de Jest.
 */
import { reportError } from '../services/monitoring';

export type LogTag = 'db' | 'sync' | 'auth' | 'notif' | 'workout' | 'app';

export interface Logger {
  debug: (...args: unknown[]) => void;
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

const silent = process.env.NODE_ENV === 'test';
const isDev = typeof __DEV__ !== 'undefined' && __DEV__;

export function createLogger(tag: LogTag): Logger {
  const prefix = `[${tag}]`;
  return {
    debug: (...args) => {
      if (!silent && isDev) console.log(prefix, ...args);
    },
    info: (...args) => {
      if (!silent) console.log(prefix, ...args);
    },
    warn: (...args) => {
      if (!silent) console.warn(prefix, ...args);
    },
    error: (...args) => {
      if (silent) return;
      console.error(prefix, ...args);
      // Los errores del log llegan a Sentry (si está configurado) con la etiqueta de origen.
      reportError(args.find((a) => a instanceof Error) ?? args.map(String).join(' '), tag);
    },
  };
}
