import 'react-native-url-polyfill/auto';
import '../devtools';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { LoadingView, StateView } from '../components/ui/StateView';
import { useAppBootstrap } from '../hooks/useAppBootstrap';
import { useAuthDeepLink } from '../hooks/useAuthDeepLink';
import { initMonitoring, wrapRootComponent } from '../services/monitoring';
import { selectNeedsOnboarding, useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useAppFonts } from '../theme/fonts';
import { fontFamily, useTheme } from '../theme/theme';

// Antes de renderizar nada, para captar también los errores del arranque.
initMonitoring();

export const unstable_settings = {
  // Al entrar por un deep link (p. ej. el link del email → Cuenta), las pestañas quedan debajo
  // y el modal se puede cerrar.
  anchor: '(tabs)',
};

function RootLayout() {
  const bootstrap = useAppBootstrap();
  const fonts = useAppFonts();
  const { colors, isDark } = useTheme();
  useAuthDeepLink(bootstrap.status === 'ready');
  const profile = useProfileStore((s) => s.profile);
  const deviceOnboardingDone = useSettingsStore((s) => s.onboardingDone);
  const needsOnboarding = selectNeedsOnboarding(profile, deviceOnboardingDone);

  if (bootstrap.status !== 'ready' || !fonts.ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {bootstrap.status === 'loading' || bootstrap.status === 'ready' ? (
          <LoadingView label="Preparando tus datos…" />
        ) : (
          <StateView
            icon="alert-circle-outline"
            title="No se pudo iniciar la app"
            message={bootstrap.message}
            actionLabel="Reintentar"
            onAction={bootstrap.retry}
          />
        )}
        <StatusBar style={isDark ? 'light' : 'dark'} />
      </View>
    );
  }

  return (
    <>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.background },
          headerShadowVisible: false,
          headerTitleStyle: { fontFamily: fontFamily.bold, color: colors.text },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        {/* Hasta completar (o saltear) el onboarding, es la única pantalla disponible. */}
        <Stack.Protected guard={needsOnboarding}>
          <Stack.Screen name="onboarding" options={{ headerShown: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!needsOnboarding}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="workout" options={{ title: 'Sesión en curso', headerBackTitle: 'Inicio' }} />
          <Stack.Screen name="settings" options={{ title: 'Ajustes', headerBackTitle: 'Inicio' }} />
          <Stack.Screen name="import" options={{ title: 'Importar historial', headerBackTitle: 'Ajustes' }} />
          <Stack.Screen name="ranks" options={{ title: 'Rangos de fuerza', headerBackTitle: 'Historial' }} />
          <Stack.Screen name="body-weight" options={{ title: 'Tu peso', headerBackTitle: 'Ajustes' }} />
          <Stack.Screen name="exercise/[id]" options={{ title: 'Ejercicio', headerBackTitle: 'Volver' }} />
          <Stack.Screen name="session/[id]" options={{ title: 'Sesión', headerBackTitle: 'Volver' }} />
        </Stack.Protected>
        <Stack.Screen name="account" options={{ title: 'Cuenta', presentation: 'modal' }} />
      </Stack>
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </>
  );
}

export default wrapRootComponent(RootLayout);
