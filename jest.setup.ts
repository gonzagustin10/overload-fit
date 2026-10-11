// Módulos nativos que no existen en Node.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);

// Los íconos cargan su fuente de forma asíncrona (warnings de act() en los tests); no aportan al test.
jest.mock('@expo/vector-icons/Ionicons', () => ({ __esModule: true, default: () => null }));
