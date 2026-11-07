import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { Text } from './Text';

interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Cómo mostrar el valor (ej. 90 → "90 s"). */
  format?: (value: number) => string;
}

/** Control numérico − valor +, accesible como "adjustable" para lectores de pantalla. */
export function Stepper({ label, value, onChange, min = 0, max = Number.MAX_SAFE_INTEGER, step = 1, format = String }: StepperProps) {
  const { colors } = useTheme();
  const canDecrement = value - step >= min;
  const canIncrement = value + step <= max;

  const change = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next !== value) onChange(next);
  };

  const button = (icon: 'remove' | 'add', enabled: boolean, delta: number) => (
    <Pressable
      accessibilityElementsHidden
      importantForAccessibility="no"
      onPress={() => change(delta)}
      disabled={!enabled}
      hitSlop={6}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: colors.surfaceMuted },
        pressed && styles.pressed,
        !enabled && styles.disabled,
      ]}
    >
      <Ionicons name={icon} size={18} color={colors.text} />
    </Pressable>
  );

  return (
    <View
      style={styles.container}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: format(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => change(e.nativeEvent.actionName === 'increment' ? step : -step)}
    >
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <View style={styles.controls}>
        {button('remove', canDecrement, -step)}
        <Text style={[styles.value, { color: colors.text }]}>{format(value)}</Text>
        {button('add', canIncrement, step)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs, alignItems: 'center' },
  label: { fontSize: fontSize.xs, fontWeight: '600', textTransform: 'uppercase' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  button: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  value: { minWidth: 44, textAlign: 'center', fontSize: fontSize.md, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.35 },
});
