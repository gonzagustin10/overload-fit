import * as Sentry from '@sentry/react-native';

const DSN = process.env.EXPO_PUBLIC_SENTRY_DSN;

/** Sin DSN (o en desarrollo, donde ya está la Console) no se envía nada. */
export const isMonitoringEnabled = !!DSN && !__DEV__;

/**
 * Reporte de crashes y errores a Sentry. Sin datos personales (`sendDefaultPii` apagado),
 * sin trazas de rendimiento ni replays: solo errores.
 */
export function initMonitoring(): void {
  Sentry.init({
    dsn: DSN,
    enabled: isMonitoringEnabled,
    sendDefaultPii: false,
    tracesSampleRate: 0,
  });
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
