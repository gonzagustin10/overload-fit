import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { radius, spacing, useTheme } from '../../theme/theme';

interface CardProps {
  children: ReactNode;
  /** Si se pasa, la tarjeta es presionable. */
  onPress?: () => void;
  /** Resalta la tarjeta (ej. rutina activa). */
  highlighted?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

export function Card({ children, onPress, highlighted = false, style, accessibilityLabel }: CardProps) {
  const { colors, isDark } = useTheme();

  const cardStyle = [
    styles.card,
    {
      backgroundColor: colors.surface,
      borderColor: highlighted ? colors.primary : colors.border,
      // El diseño usa borde sutil en lugar de sombra; en claro queda una sombra casi imperceptible.
      shadowOpacity: isDark ? 0 : 0.04,
    },
    highlighted && styles.highlighted,
    style,
  ];

  if (!onPress) {
    return (
      <View style={cardStyle} accessibilityLabel={accessibilityLabel}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [cardStyle, pressed && styles.pressed]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    borderWidth: 1,
    padding: spacing.lg,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 8,
    elevation: 0,
  },
  highlighted: { borderWidth: 2 },
  pressed: { opacity: 0.9 },
});
