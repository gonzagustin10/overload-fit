import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import { RANK_TIERS } from '../../utils/rankings';
import { Text } from '../ui/Text';

interface RankBadgeProps {
  tierIndex: number;
  size?: 'sm' | 'lg';
}

/** El rango como escudo de color y su nombre. El nombre siempre va: el color solo no alcanza. */
export function RankBadge({ tierIndex, size = 'sm' }: RankBadgeProps) {
  const { colors } = useTheme();
  const tier = RANK_TIERS[Math.min(Math.max(tierIndex, 0), RANK_TIERS.length - 1)];
  if (!tier) return null;
  const large = size === 'lg';

  return (
    <View style={styles.row} accessible accessibilityLabel={`Rango ${tier.label}`}>
      <Ionicons name="shield" size={large ? 40 : 20} color={tier.color} />
      <Text style={[large ? styles.large : styles.small, { color: colors.text }]}>{tier.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  small: { fontSize: fontSize.sm, fontWeight: '700' },
  large: { fontSize: fontSize.xxl, fontWeight: '800' },
});
