// Módulos nativos que no existen en Node.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// Los íconos cargan su fuente de forma asíncrona (warnings de act() en los tests); no aportan al test.
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: () => null }));

// Notificaciones del descanso: un notifier espía único. Los tests que prueban el
// notifier real usan jest.requireActual.
jest.mock('./src/services/restNotifications', () => {
  const notifier = { schedule: jest.fn(() => Promise.resolve()), cancel: jest.fn(() => Promise.resolve()) };
  return {
    getRestNotifier: () => notifier,
    prepareRestNotifications: jest.fn(() => Promise.resolve(true)),
    // Sin expo-notifications: los avisos de racha y de sesión abierta no hacen nada.
    loadNotifications: jest.fn(() => Promise.resolve(null)),
  };
});

jest.mock('@react-native-community/netinfo', () =>
  require('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

// Sentry es un módulo nativo: en los tests se reemplaza por un espía.
jest.mock('@sentry/react-native', () => ({
  init: jest.fn(),
  withScope: jest.fn((cb: (scope: { setTag: jest.Mock }) => void) => cb({ setTag: jest.fn() })),
  captureException: jest.fn(),
  logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
  wrap: <T>(component: T) => component,
}));

// Pantalla encendida y voz: módulos nativos.
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-speech', () => ({ speak: jest.fn(), stop: jest.fn(() => Promise.resolve()) }));
