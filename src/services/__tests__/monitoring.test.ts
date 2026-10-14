import * as Sentry from '@sentry/react-native';

type Monitoring = typeof import('../monitoring');

/** Carga el módulo con un DSN y modo (dev/release) dados: ambos se leen al importarlo. */
function load(dsn: string | undefined, dev: boolean): Monitoring {
  const globals = globalThis as { __DEV__?: boolean };
  const previous = globals.__DEV__;
  if (dsn) process.env.EXPO_PUBLIC_SENTRY_DSN = dsn;
  else delete process.env.EXPO_PUBLIC_SENTRY_DSN; // asignar undefined lo guardaría como "undefined"
  globals.__DEV__ = dev;
  let loaded!: Monitoring;
  jest.isolateModules(() => {
    loaded = jest.requireActual<Monitoring>('../monitoring');
  });
  globals.__DEV__ = previous;
  return loaded;
}

beforeEach(() => jest.clearAllMocks());
afterAll(() => delete process.env.EXPO_PUBLIC_SENTRY_DSN);

describe('monitoring', () => {
  it('en release con DSN reporta errores, y los strings como Error', () => {
    const monitoring = load('https://key@o1.ingest.sentry.io/2', false);
    monitoring.initMonitoring();
    monitoring.reportError(new Error('boom'), 'db');
    monitoring.reportError('texto suelto');

    expect(Sentry.init).toHaveBeenCalledWith(expect.objectContaining({ enabled: true, sendDefaultPii: false }));
    expect(Sentry.captureException).toHaveBeenCalledTimes(2);
    expect(jest.mocked(Sentry.captureException).mock.calls[1]?.[0]).toEqual(new Error('texto suelto'));
  });

  it('en release manda los logs a Sentry → Logs con su etiqueta', () => {
    const monitoring = load('https://key@o1.ingest.sentry.io/2', false);
    monitoring.initMonitoring();
    monitoring.reportLog('warn', 'Falló el sync', 'sync');

    expect(Sentry.init).toHaveBeenCalledWith(expect.objectContaining({ enableLogs: true }));
    expect(Sentry.logger.warn).toHaveBeenCalledWith('Falló el sync', { tag: 'sync' });
  });

  it.each([
    ['sin DSN', undefined, false],
    ['en desarrollo', 'https://key@o1.ingest.sentry.io/2', true],
  ])('%s no envía nada', (_name, dsn, dev) => {
    const monitoring = load(dsn, dev);
    monitoring.initMonitoring();
    monitoring.reportError(new Error('boom'));
    monitoring.reportLog('info', 'hola', 'app');

    expect(Sentry.init).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(Sentry.captureException).not.toHaveBeenCalled();
    expect(Sentry.logger.info).not.toHaveBeenCalled();
  });
});
