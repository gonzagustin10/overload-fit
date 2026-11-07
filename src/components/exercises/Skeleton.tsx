import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';

import { radius, spacing, useTheme } from '../../theme/theme';

/** Bloque gris que pulsa suavemente. Decorativo: lo anuncia el contenedor. */
export function SkeletonBlock({
  width = '100%',
  height = 14,
  borderRadius = radius.sm,
  style,
}: {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const [opacity] = useState(() => new Animated.Value(0.45));

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[{ width, height, borderRadius, backgroundColor: colors.surfaceMuted, opacity }, style]} />;
}

/** Esqueleto de la lista del catálogo. */
export function ExerciseListSkeleton({ rows = 8 }: { rows?: number }) {
  const { colors } = useTheme();
  return (
    <View style={styles.list} accessible accessibilityLabel="Cargando ejercicios" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <SkeletonBlock width={40} height={40} borderRadius={radius.md} />
          <View style={styles.lines}>
            <SkeletonBlock width="65%" height={14} />
            <SkeletonBlock width="40%" height={11} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Esqueleto de la ficha de un ejercicio (cabecera, pestañas, récords y gráfico). */
export function ExerciseDetailSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={styles.detail} accessible accessibilityLabel="Cargando ejercicio" accessibilityRole="progressbar">
      <View style={styles.header}>
        <SkeletonBlock width={52} height={52} borderRadius={radius.md} />
        <SkeletonBlock width="50%" height={14} />
      </View>
      <View style={styles.header}>
        <SkeletonBlock width={84} height={36} borderRadius={radius.pill} />
        <SkeletonBlock width={64} height={36} borderRadius={radius.pill} />
        <SkeletonBlock width={84} height={36} borderRadius={radius.pill} />
      </View>
      <SkeletonBlock height={96} borderRadius={radius.lg} />
      <View style={styles.grid}>
        {Array.from({ length: 4 }, (_, i) => (
          <SkeletonBlock key={i} width="48%" height={84} borderRadius={radius.lg} />
        ))}
      </View>
      <View style={[styles.card, styles.chart, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <SkeletonBlock width="35%" height={12} />
        <SkeletonBlock height={160} borderRadius={radius.md} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 60,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.lg,
  },
  lines: { flex: 1, gap: spacing.sm },
  detail: { padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  chart: { flexDirection: 'column', alignItems: 'stretch' },
});
