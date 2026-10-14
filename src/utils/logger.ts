/**
 * Logs con etiqueta para depurar en el dispositivo. En desarrollo aparecen en la terminal
 * de `npx expo start` y en la Console de React Native DevTools; en un APK de release van
 * a logcat (`adb logcat`).
 *
 * - debug: solo en desarrollo (detalle fino: cada push/pull, cada notificación).
 * - info / warn / error: siempre. En release también llegan a Sentry → Logs (con los emails
 *   enmascarados), y los error además como Issue.
 * En los tests no imprime nada, para no ensuciar la salida de Jest.
 */
import { reportError, reportLog } from '../services/monitoring';

export type LogTag = 'db' | 'sync' | 'auth' | 'notif' | 'workout' | 'app';
export type LogLevel = 'info' | 'warn' | 'error';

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
      if (silent) return;
      console.log(prefix, ...args);
      reportLog('info', formatLogArgs(args), tag);
    },
    warn: (...args) => {
      if (silent) return;
      console.warn(prefix, ...args);
      reportLog('warn', formatLogArgs(args), tag);
    },
    error: (...args) => {
      if (silent) return;
      console.error(prefix, ...args);
      // Los errores del log llegan a Sentry (si está configurado) con la etiqueta de origen.
      const message = formatLogArgs(args);
      reportLog('error', message, tag);
      reportError(args.find((a) => a instanceof Error) ?? message, tag);
    },
  };
}

const EMAIL = /([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;

/**
 * Arma el texto de un log para enviarlo fuera del dispositivo: une los argumentos (los Error
 * por su mensaje, los objetos como JSON) y enmascara los emails (`y***@example.com`).
 */
export function formatLogArgs(args: readonly unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === 'string') return arg;
      if (arg instanceof Error) return arg.message;
      try {
        return JSON.stringify(arg) ?? String(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ')
    .replace(EMAIL, '$1***@$2');
}
