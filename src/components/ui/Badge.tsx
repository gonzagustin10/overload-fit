import { StyleSheet, Text, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';

interface BadgeProps {
  label: string;
  tone?: 'primary' | 'success' | 'neutral';
}

/** Etiqueta pequeña de estado (ej. "Activa", "Propio"). */
export function Badge({ label, tone = 'neutral' }: BadgeProps) {
  const { colors } = useTheme();
  const palette = {
    primary: { bg: colors.primaryMuted, fg: colors.primary },
    success: { bg: colors.successMuted, fg: colors.success },
    neutral: { bg: colors.surfaceMuted, fg: colors.textMuted },
  }[tone];

  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.label, { color: palette.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  label: { fontSize: fontSize.xs, fontWeight: '600' },
});
