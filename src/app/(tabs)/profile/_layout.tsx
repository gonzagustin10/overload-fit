import { Stack } from 'expo-router';

import { useStackScreenOptions } from '../../../components/ui/stackScreenOptions';

export default function ProfileLayout() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Perfil' }} />
    </Stack>
  );
}
