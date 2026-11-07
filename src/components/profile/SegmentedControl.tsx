import { Pressable, StyleSheet, View } from 'react-native';

import { useTheme } from '../../theme/theme';
import { Text } from '../ui/Text';

interface SegmentedControlProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T | null;
  onChange: (value: T) => void;
  accessibilityLabel: string;
}

/**
 * Segmented de v0 (profile-screen.tsx): pista muted con p-0.5 y radio 8; cada segmento mide h-9
 * (36) × min-w-12 (48), px-3, texto de 12 px en negrita; el activo es "card" con sombra suave.
 */
export function SegmentedControl<T extends string>({ options, value, onChange, accessibilityLabel }: SegmentedControlProps<T>) {
  const { colors, isDark } = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
    >
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ selected, checked: selected }}
            hitSlop={{ top: 4, bottom: 4 }}
            onPress={() => onChange(option.value)}
            style={[
              styles.segment,
              selected && { backgroundColor: colors.surface, shadowOpacity: isDark ? 0 : 0.08, elevation: isDark ? 0 : 1 },
            ]}
          >
            <Text style={[styles.label, { color: selected ? colors.text : colors.textMuted }]}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', borderRadius: 8, padding: 2 },
  segment: {
    height: 36,
    minWidth: 48,
    borderRadius: 6,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    shadowOpacity: 0,
  },
  label: { fontSize: 12, fontWeight: '700' },
});
