import 'react-native-url-polyfill/auto';
import '../devtools';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { LoadingView, StateView } from '../components/ui/StateView';
import { useAppBootstrap } from '../hooks/useAppBootstrap';
import { useTheme } from '../theme/theme';

export default function RootLayout() {
  const bootstrap = useAppBootstrap();
  const { colors, isDark } = useTheme();

  if (bootstrap.status !== 'ready') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        {bootstrap.status === 'loading' ? (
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
          headerStyle: { backgroundColor: colors.surface },
          headerTintColor: colors.text,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="workout" options={{ title: 'Sesión en curso', headerBackTitle: 'Inicio' }} />
        <Stack.Screen name="account" options={{ title: 'Cuenta', presentation: 'modal' }} />
      </Stack>
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </>
  );
}
