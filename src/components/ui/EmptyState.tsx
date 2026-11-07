import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '../../theme/theme';
import { Text } from './Text';

interface EmptyStateProps {
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  description: string;
  action?: ReactNode;
}

/** Estado vacío de v0: tarjeta con borde punteado, ícono en caja de acento, título, descripción y acción. */
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.box, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name={icon} size={28} color={colors.primaryStrong} />
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.description, { color: colors.textMuted }]}>{description}</Text>
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingHorizontal: spacing.xl,
    paddingVertical: 40,
  },
  iconBox: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  texts: { gap: 4, alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  description: { fontSize: 14, textAlign: 'center' },
});
