import { Stack } from 'expo-router';

/** Sin header nativo: cada pantalla dibuja su ScreenHeader como en v0. */
export default function ExercisesLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
