import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { radius, useTheme } from '../../theme/theme';
import type { Equipment } from '../../types/types';

type IconName = keyof typeof Ionicons.glyphMap;

const EQUIPMENT_ICON: Record<Equipment, IconName> = {
  barbell: 'barbell-outline',
  dumbbell: 'fitness-outline',
  machine: 'cog-outline',
  cable: 'swap-vertical-outline',
  bodyweight: 'body-outline',
  kettlebell: 'barbell-outline',
  band: 'infinite-outline',
  other: 'ellipse-outline',
};

/** Miniatura cuadrada con el ícono del equipamiento (decorativa). */
export function ExerciseThumb({ equipment, size = 44 }: { equipment: Equipment; size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.thumb, { width: size, height: size, backgroundColor: colors.surfaceMuted }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Ionicons name={EQUIPMENT_ICON[equipment]} size={Math.round(size * 0.45)} color={colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
