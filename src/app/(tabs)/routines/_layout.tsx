import { Stack } from 'expo-router';

import { useStackScreenOptions } from '../../../components/ui/stackScreenOptions';

export default function RoutinesLayout() {
  return (
    <Stack screenOptions={{ ...useStackScreenOptions(), headerShown: false }}>
      <Stack.Screen name="index" options={{ title: 'Mis rutinas' }} />
      <Stack.Screen name="new" options={{ title: 'Nueva rutina' }} />
      <Stack.Screen name="[id]/edit" options={{ title: 'Editar rutina' }} />
    </Stack>
  );
}
