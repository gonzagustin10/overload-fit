// Configuración de Metro: Sentry (Debug IDs) y lo que expo-sqlite necesita en web.
// Sentry: agrega Debug IDs a los bundles para simbolizar los stack traces de producción.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');

const config = getSentryExpoConfig(__dirname);

// expo-sqlite en web corre SQLite compilado a WebAssembly (wa-sqlite.wasm).
config.resolver.assetExts.push('wasm');

// Headers COEP/COOP: habilitan SharedArrayBuffer, que usa el worker de SQLite en web.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
