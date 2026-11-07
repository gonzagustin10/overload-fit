import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import { RANK_TIERS } from '../../utils/rankings';
import { Text } from '../ui/Text';
import { hexagonPoints, rankStyleAt } from './rankStyle';

type BadgeSize = 'sm' | 'md' | 'lg';

interface RankBadgeProps {
  tierIndex: number;
  /** v0: sm 40, md 56, lg 112. */
  size?: BadgeSize;
  /** Muestra el nombre del rango junto a la insignia (por defecto sí). */
  showLabel?: boolean;
  /** Insignia vacía (sin rango todavía): hexágono apagado con un guion. */
  empty?: boolean;
}

/** Medidas de v0: size-10 text-xs · size-14 text-base · size-28 text-3xl; corona size-3 / 3.5 / 6. */
const DIMS: Record<BadgeSize, { box: number; text: number; icon: number }> = {
  sm: { box: 40, text: 12, icon: 12 },
  md: { box: 56, text: 16, icon: 14 },
  lg: { box: 112, text: 30, icon: 24 },
};

/**
 * Insignia hexagonal de v0 (clipPath polígono con degradé a 145° y el número de nivel).
 * Los 7 rangos usan la paleta de v0 extendida (ver rankStyle). El nombre siempre puede ir al lado:
 * el color solo no distingue un rango.
 */
export function RankBadge({ tierIndex, size = 'sm', showLabel = true, empty = false }: RankBadgeProps) {
  const { colors } = useTheme();
  const index = Math.min(Math.max(tierIndex, 0), RANK_TIERS.length - 1);
  const tier = RANK_TIERS[index];
  if (!tier) return null;
  const d = DIMS[size];
  const s = rankStyleAt(index);
  const gradientId = `rank-${tier.key}-${size}`;
  const isTop = index === RANK_TIERS.length - 1;

  const hexagon = (
    <View style={{ width: d.box, height: d.box }} importantForAccessibility="no-hide-descendants">
      <Svg width={d.box} height={d.box} style={StyleSheet.absoluteFill}>
        {empty ? (
          <Polygon points={hexagonPoints(d.box)} fill={colors.surfaceMuted} />
        ) : (
          <>
            <Defs>
              {/* 145° de CSS: vector (0,57; 0,82) desde el centro. */}
              <LinearGradient id={gradientId} x1="0.213" y1="0.09" x2="0.787" y2="0.91">
                <Stop offset="0" stopColor={s.from} />
                <Stop offset="1" stopColor={s.to} />
              </LinearGradient>
            </Defs>
            <Polygon points={hexagonPoints(d.box)} fill={`url(#${gradientId})`} />
          </>
        )}
      </Svg>
      <View style={styles.center}>
        {!empty && isTop ? <Ionicons name="star" size={d.icon} color={s.fg} style={styles.crown} /> : null}
        <Text mono style={{ fontSize: d.text, lineHeight: d.text, fontWeight: '700', color: empty ? colors.textMuted : s.fg }}>
          {empty ? '–' : index + 1}
        </Text>
      </View>
    </View>
  );

  const label = empty ? 'Sin rango' : `Rango ${tier.label}, nivel ${index + 1} de ${RANK_TIERS.length}`;
  if (!showLabel) {
    return (
      <View accessible accessibilityRole="image" accessibilityLabel={label}>
        {hexagon}
      </View>
    );
  }
  return (
    <View style={styles.row} accessible accessibilityRole="image" accessibilityLabel={label}>
      {hexagon}
      <Text style={[styles.name, { color: colors.text }]}>{empty ? 'Sin rango' : tier.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  center: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  crown: { marginBottom: -1 },
  name: { fontSize: fontSize.sm, fontWeight: '700' },
});
