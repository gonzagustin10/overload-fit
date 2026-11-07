import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import { Text } from './Text';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  /** Muestra "Volver". Por defecto vuelve con router.back(). */
  back?: boolean | (() => void);
  /** Elemento a la derecha de la fila superior (botón, píldora…). */
  action?: ReactNode;
  /** Título grande de 28 px (por defecto) o de 20 px. */
  large?: boolean;
  /** Suma el inset superior (false si ya hay otra cosa encima). */
  safeTop?: boolean;
}

/** Encabezado dentro del contenido, igual al ScreenHeader de v0 (título grande, "Volver" en naranja). */
export function ScreenHeader({ title, subtitle, back, action, large = true, safeTop = true }: ScreenHeaderProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const onBack = typeof back === 'function' ? back : () => router.back();

  return (
    <View
      style={[
        styles.container,
        { paddingTop: (safeTop ? insets.top : 0) + spacing.sm, backgroundColor: colors.background },
      ]}
    >
      {(back || action) && (
        <View style={styles.row}>
          {back ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Volver"
              onPress={onBack}
              hitSlop={8}
              style={({ pressed }) => [styles.back, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name="chevron-back" size={20} color={colors.primary} />
              <Text style={[styles.backLabel, { color: colors.primary }]}>Volver</Text>
            </Pressable>
          ) : (
            <View />
          )}
          {action}
        </View>
      )}
      <Text
        accessibilityRole="header"
        style={[large ? styles.titleLarge : styles.title, { color: colors.text }]}
        numberOfLines={2}
      >
        {title}
      </Text>
      {subtitle ? <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  row: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  back: { minHeight: 44, flexDirection: 'row', alignItems: 'center', marginLeft: -8, paddingRight: 8 },
  backLabel: { fontSize: fontSize.sm, fontWeight: '500' },
  titleLarge: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.3 },
  subtitle: { fontSize: fontSize.sm, marginTop: 2 },
});
