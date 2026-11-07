import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { radius, useTheme } from '../../theme/theme';
import { Text } from './Text';

interface ChipProps extends Pick<PressableProps, 'onLongPress' | 'delayLongPress' | 'accessibilityActions' | 'onAccessibilityAction' | 'accessibilityHint'> {
  label: string;
  selected?: boolean;
  onPress?: () => void;
}

export function Chip({ label, selected = false, onPress, ...pressableProps }: ChipProps) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      {...pressableProps}
      onPress={onPress}
      disabled={!onPress}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
        },
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.label, { color: selected ? colors.primaryText : colors.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    borderRadius: radius.pill,
    borderWidth: 1,
    minHeight: 36,
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  label: { fontSize: 13, fontWeight: '600' },
  pressed: { opacity: 0.8 },
});
