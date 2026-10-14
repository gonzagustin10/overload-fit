import * as Sentry from '@sentry/react-native';

import type { LogLevel, LogTag } from '../utils/logger';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Sin DSN (o en desarrollo, donde ya está la Console) no se envía nada. */
export const isMonitoringEnabled = !!DSN && !__DEV__;

/**
 * Reporte de crashes, errores y logs a Sentry. Sin datos personales (`sendDefaultPii` apagado),
 * sin trazas de rendimiento ni replays.
 */
export function initMonitoring(): void {
  Sentry.init({
    dsn: DSN,
    enabled: isMonitoringEnabled,
    sendDefaultPii: false,
    tracesSampleRate: 0,
    // Los log.info/warn/error de la app llegan a Sentry → Logs (ver reportLog).
    enableLogs: true,
  });
}

/** Envía una línea del logger a Sentry → Logs. El texto ya viene sin emails (`formatLogArgs`). */
export function reportLog(level: LogLevel, message: string, tag: LogTag): void {
  if (!isMonitoringEnabled) return;
  const { logger } = Sentry;
  logger[level](message, { tag });
}

/** Reporta un error manejado (los no manejados y los crashes nativos los capta el SDK). */
export function reportError(error: unknown, context?: string): void {
  if (!isMonitoringEnabled) return;
  Sentry.withScope((scope) => {
    if (context) scope.setTag('context', context);
    Sentry.captureException(error instanceof Error ? error : new Error(String(error)));
  });
}

export const wrapRootComponent = Sentry.wrap;
