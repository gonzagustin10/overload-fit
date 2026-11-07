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

/** Esqueleto de la lista del catálogo: Panel con 7 filas y divisores, como en v0. */
export function ExerciseListSkeleton({ rows = 7 }: { rows?: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessible
      accessibilityLabel="Cargando ejercicios"
      accessibilityRole="progressbar"
    >
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
          <SkeletonBlock width={44} height={44} borderRadius={12} />
          <View style={styles.lines}>
            <SkeletonBlock width="60%" height={16} />
            <SkeletonBlock width="40%" height={12} />
          </View>
        </View>
      ))}
    </View>
  );
}

/** Esqueleto de la ficha de un ejercicio (músculos, tiles y gráfico). */
export function ExerciseDetailSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={styles.detail} accessible accessibilityLabel="Cargando ejercicio" accessibilityRole="progressbar">
      <SkeletonBlock height={112} borderRadius={radius.lg} />
      <View style={styles.grid}>
        {Array.from({ length: 3 }, (_, i) => (
          <SkeletonBlock key={i} width="31%" height={72} borderRadius={radius.md} />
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
  panel: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10 },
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
  lines: { flex: 1, gap: 6 },
  detail: { padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'space-between' },
  chart: { flexDirection: 'column', alignItems: 'stretch' },
});
