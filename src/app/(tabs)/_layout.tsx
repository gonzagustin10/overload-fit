import { Tabs } from 'expo-router/js-tabs';

import { AppTabBar } from '../../components/ui/AppTabBar';
import { useTheme } from '../../theme/theme';

/**
 * Cinco pestañas como en v0 (Inicio, Rutinas, Entrenar, Historial, Perfil). "Entrenar" es el botón
 * central de la barra (no es una ruta). Ejercicios sigue siendo una ruta, pero se llega desde los
 * accesos rápidos de Inicio, así que no aparece en la barra. Cada pantalla dibuja su propio encabezado.
 */
export default function TabsLayout() {
  const { colors } = useTheme();

  return (
    <Tabs
      tabBar={(props) => <AppTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="routines" options={{ title: 'Rutinas' }} />
      <Tabs.Screen name="exercises" options={{ title: 'Ejercicios' }} />
      <Tabs.Screen name="history" options={{ title: 'Historial' }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
