// Configuración de Metro. Solo agrega lo que expo-sqlite necesita en web;
// en Android/iOS no cambia nada.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite en web corre SQLite compilado a WebAssembly (wa-sqlite.wasm).
config.resolver.assetExts.push('wasm');

// Headers COEP/COOP: habilitan SharedArrayBuffer, que usa el worker de SQLite en web.
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
