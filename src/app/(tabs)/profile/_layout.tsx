import { Stack } from 'expo-router';

import { useStackScreenOptions } from '../../../components/ui/stackScreenOptions';

export default function ProfileLayout() {
  const options = useStackScreenOptions();
  // Cada pantalla dibuja su propio ScreenHeader (como v0): sin header nativo.
  return (
    <Stack screenOptions={{ ...options, headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
