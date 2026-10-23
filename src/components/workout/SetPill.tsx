import { StyleSheet, Text, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { WeightUnit } from '../../types/types';
import { formatWeight } from '../../utils/format';

/** Una serie registrada en formato compacto: "40 × 8", "C · 20 × 10" (calentamiento) o "12" (sin peso). */
export function SetPill({
  weightKg,
  reps,
  warmup,
  done,
  unit,
}: {
  weightKg: number;
  reps: number;
  warmup: boolean;
  done: boolean;
  unit: WeightUnit;
}) {
  const { colors } = useTheme();
  const label = `${warmup ? 'C · ' : ''}${weightKg > 0 ? `${formatWeight(weightKg, unit)} × ` : ''}${reps}`;
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: warmup ? colors.primaryMuted : colors.surfaceMuted },
        !done && styles.notDone,
      ]}
      accessibilityLabel={`${warmup ? 'Calentamiento, ' : ''}${weightKg > 0 ? `${formatWeight(weightKg, unit)} ${unit} por ` : ''}${reps} repeticiones${done ? '' : ', no completada'}`}
    >
      <Text style={[styles.pillText, { color: warmup ? colors.primary : colors.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  pillText: { fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  notDone: { opacity: 0.45 },
});
