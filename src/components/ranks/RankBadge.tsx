import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import { RANK_TIERS } from '../../utils/rankings';
import { Text } from '../ui/Text';

interface RankBadgeProps {
  tierIndex: number;
  size?: 'sm' | 'lg';
  /** Muestra el nombre del rango junto al escudo (por defecto sí). */
  showLabel?: boolean;
  /** Halo de círculos concéntricos translúcidos detrás del escudo (solo tamaño grande). */
  glow?: boolean;
}

/** Círculos del halo: [escala respecto del contenedor, alfa en hex]. De afuera hacia adentro. */
const GLOW_RINGS = [
  [1, '10'],
  [0.78, '1A'],
  [0.58, '26'],
] as const;

/** Rangos cuyo color es claro: el número del escudo va oscuro para que se lea. */
const DARK_TEXT_TIERS = new Set(['silver', 'gold', 'platinum']);

/** El rango como escudo de color con su nivel y su nombre. El nombre siempre va: el color solo no alcanza. */
export function RankBadge({ tierIndex, size = 'sm', showLabel = true, glow = false }: RankBadgeProps) {
  const { colors } = useTheme();
  const index = Math.min(Math.max(tierIndex, 0), RANK_TIERS.length - 1);
  const tier = RANK_TIERS[index];
  if (!tier) return null;
  const large = size === 'lg';
  const shield = large ? 104 : 36;
  const numberColor = DARK_TEXT_TIERS.has(tier.key) ? '#0A0A0B' : '#FFFFFF';

  const halo = large && glow ? shield * 1.9 : shield;
  const icon = (
    <View style={[styles.shield, { width: halo, height: halo }]}>
      {large && glow && (
        <View style={styles.glow} pointerEvents="none" importantForAccessibility="no-hide-descendants">
          {GLOW_RINGS.map(([scale, alpha]) => (
            <View
              key={scale}
              style={{
                position: 'absolute',
                width: halo * scale,
                height: halo * scale,
                borderRadius: halo,
                backgroundColor: `${tier.color}${alpha}`,
              }}
            />
          ))}
        </View>
      )}
      <Ionicons name="shield" size={shield} color={tier.color} />
      <Text
        mono
        style={[styles.level, { color: numberColor, fontSize: large ? 36 : fontSize.sm, fontWeight: '700' }]}
      >
        {index + 1}
      </Text>
    </View>
  );

  return (
    <View
      style={large ? styles.column : styles.row}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`Rango ${tier.label}`}
    >
      {icon}
      {showLabel && (
        <Text style={large ? [styles.large, { color: colors.text }] : [styles.small, { color: colors.text }]}>
          {tier.label}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  column: { alignItems: 'center', gap: spacing.sm },
  shield: { alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  level: { position: 'absolute', textAlign: 'center' },
  small: { fontSize: fontSize.sm, fontWeight: '700' },
  large: { fontSize: fontSize.xxl, fontWeight: '900' },
});
