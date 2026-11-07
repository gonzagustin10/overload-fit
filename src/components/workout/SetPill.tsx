import { StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { SetType, WeightUnit } from '../../types/types';
import { formatWeight } from '../../utils/format';
import { SET_TYPE_LABELS } from '../../utils/labels';
import { Text } from '../ui/Text';

/**
 * Una serie registrada en formato compacto: "40 × 8", "12" (sin peso), y con la inicial del tipo
 * si no es normal: "C · 20 × 10" (calentamiento), "D · 30 × 6" (descendente), "F · 40 × 9" (al fallo).
 */
export function SetPill({
  weightKg,
  reps,
  setType,
  done,
  unit,
}: {
  weightKg: number;
  reps: number;
  setType: SetType;
  done: boolean;
  unit: WeightUnit;
}) {
  const { colors } = useTheme();
  const special = setType !== 'normal';
  const prefix = special ? `${SET_TYPE_LABELS[setType].short} · ` : '';
  const label = `${prefix}${weightKg > 0 ? `${formatWeight(weightKg, unit)} × ` : ''}${reps}`;
  const typeName = special ? `${SET_TYPE_LABELS[setType].name}, ` : '';
  return (
    <View
      style={[styles.pill, { backgroundColor: special ? colors.primaryMuted : colors.surfaceMuted }, !done && styles.notDone]}
      accessibilityLabel={`${typeName}${weightKg > 0 ? `${formatWeight(weightKg, unit)} ${unit} por ` : ''}${reps} repeticiones${done ? '' : ', no completada'}`}
    >
      <Text style={[styles.pillText, { color: special ? colors.primary : colors.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  pillText: { fontSize: fontSize.sm, fontWeight: '600', fontVariant: ['tabular-nums'] },
  notDone: { opacity: 0.45 },
});
