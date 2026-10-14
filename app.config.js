// Variantes de la app: el development build se instala al lado del APK de prueba/producción.
// https://docs.expo.dev/tutorial/eas/multiple-app-variants/
//
// APP_VARIANT lo define cada perfil de eas.json. Sin la variable (p. ej. `npm start` en la PC)
// se asume 'development', que es la app que se conecta al servidor de desarrollo.
const VARIANT = process.env.APP_VARIANT || 'development';
const IS_DEV = VARIANT === 'development';

const BASE_ID = 'com.gonzagustin10.overloadfit';

// El plugin de Sentry sube los source maps en cada build. Hace falta SENTRY_AUTH_TOKEN como secret
// de EAS (ya cargado en preview y production); sin él la app igual reporta errores, pero con
// stack traces minificados.
const SENTRY_PLUGINS = process.env.SENTRY_AUTH_TOKEN
  ? [['@sentry/react-native/expo', { organization: 'prueba-19', project: 'overload-fit', url: 'https://sentry.io/' }]]
  : [];

module.exports = ({ config }) => ({
  ...config,
  plugins: [...(config.plugins ?? []), ...SENTRY_PLUGINS],
  name: IS_DEV ? 'Overload Fit (Dev)' : config.name,
  // Scheme propio: el link del email abre la variante que lo pidió y Android no pregunta con cuál abrirlo.
  scheme: IS_DEV ? 'overloadfit-dev' : config.scheme,
  ios: {
    ...config.ios,
    bundleIdentifier: IS_DEV ? `${BASE_ID}.dev` : BASE_ID,
  },
  android: {
    ...config.android,
    package: IS_DEV ? `${BASE_ID}.dev` : BASE_ID,
  },
});
