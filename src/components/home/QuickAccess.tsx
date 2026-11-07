import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { radius, useTheme } from '../../theme/theme';
import { SectionTitle } from '../ui/SectionTitle';
import { Text } from '../ui/Text';

const ITEMS: { label: string; icon: React.ComponentProps<typeof Ionicons>['name']; to: Href }[] = [
  { label: 'Ejercicios', icon: 'library-outline', to: '/(tabs)/exercises' },
  { label: 'Rangos', icon: 'trophy-outline', to: '/ranks' },
  { label: 'Historial', icon: 'bar-chart-outline', to: '/(tabs)/history' },
  { label: 'Importar', icon: 'cloud-upload-outline', to: '/import' },
];

/** "Accesos rápidos" de v0: cuadrícula de 4 con ícono naranja y etiqueta. */
export function QuickAccess() {
  const { colors } = useTheme();
  return (
    <View>
      <SectionTitle>Accesos rápidos</SectionTitle>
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
            <Ionicons name={item.icon} size={20} color={colors.primary} />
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
  grid: { flexDirection: 'row', gap: 8 },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: radius.lg,
    borderWidth: 1,
  },
  pressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
  label: { fontSize: 11, fontWeight: '600' },
});
