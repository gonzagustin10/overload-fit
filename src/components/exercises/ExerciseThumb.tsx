import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/theme';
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

/** Miniatura de v0: 44 px (size-11), rounded-xl, ícono de 20 px sobre fondo apagado (decorativa). */
export function ExerciseThumb({ equipment, size = 44 }: { equipment: Equipment; size?: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.thumb, { width: size, height: size, backgroundColor: colors.surfaceMuted }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Ionicons name={EQUIPMENT_ICON[equipment]} size={20} color={colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  thumb: { borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
