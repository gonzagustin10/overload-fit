import { Redirect, type Href } from 'expo-router';

/** Los ajustes viven ahora en la pestaña Perfil; la ruta antigua redirige para no romper enlaces. */
export default function SettingsRedirect() {
  return <Redirect href={'/profile' as Href} />;
}
