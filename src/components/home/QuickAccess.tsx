import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { Text } from '../ui/Text';

const ITEMS: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; to: Href }[] = [
  { label: 'Ejercicios', icon: 'library-outline', to: '/(tabs)/exercises' },
  { label: 'Rangos', icon: 'trophy-outline', to: '/ranks' },
  { label: 'Historial', icon: 'bar-chart-outline', to: '/(tabs)/history' },
  { label: 'Importar', icon: 'cloud-upload-outline', to: '/import' },
];

/** Atajos a Ejercicios, Rangos, Historial e Importar. */
export function QuickAccess() {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>Accesos rápidos</Text>
      <View style={styles.grid}>
        {ITEMS.map((item) => (
          <Pressable
            key={item.label}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            onPress={() => router.push(item.to)}
            style={({ pressed }) => [
              styles.item,
              { backgroundColor: colors.surface, borderColor: colors.border },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name={item.icon} size={22} color={colors.primary} />
            <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>
              {item.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '700' },
  grid: { flexDirection: 'row', gap: spacing.sm },
  item: {
    flex: 1,
    minHeight: 72,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: spacing.md,
    paddingHorizontal: 2,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },
  label: { fontSize: 11, fontWeight: '600' },
});
