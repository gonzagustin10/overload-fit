import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '../../../components/ui/Text';
import { useStackScreenOptions } from '../../../components/ui/stackScreenOptions';
import { fontSize, spacing, useTheme } from '../../../theme/theme';

function ImportAction() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Importar historial desde otra app"
      onPress={() => router.push('/import')}
      style={styles.action}
    >
      <Ionicons name="cloud-upload-outline" size={18} color={colors.primary} />
      <Text style={[styles.actionText, { color: colors.primary }]}>Importar</Text>
    </Pressable>
  );
}

export default function HistoryLayout() {
  return (
    <Stack screenOptions={useStackScreenOptions()}>
      <Stack.Screen name="index" options={{ title: 'Historial', headerRight: () => <ImportAction /> }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm },
  actionText: { fontSize: fontSize.sm, fontWeight: '700' },
});
