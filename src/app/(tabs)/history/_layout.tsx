import { Stack } from 'expo-router';

/** Sin header nativo: la pantalla dibuja su propio ScreenHeader ("Historial" + Importar). */
export default function HistoryLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
