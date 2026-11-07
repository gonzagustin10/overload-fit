import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { radius, useTheme } from '../../theme/theme';
import { Text } from './Text';

const DIMS = { sm: { box: 36, icon: 20 }, md: { box: 56, icon: 32 }, lg: { box: 80, icon: 44 } } as const;

/** Llama de racha de v0: caja redondeada con ícono y, salvo en `sm`, contador en una píldora. */
export function StreakFlame({
  days,
  atRisk = false,
  size = 'md',
}: {
  days: number;
  atRisk?: boolean;
  size?: 'sm' | 'md' | 'lg';
}) {
  const { colors } = useTheme();
  const d = DIMS[size];
  const tone = atRisk ? colors.danger : colors.primary;
  const toneBg = atRisk ? colors.dangerMuted : colors.primaryMuted;
  return (
    <View accessible accessibilityLabel={`Racha de ${days} días`} style={{ width: d.box, height: d.box }}>
      <View style={[styles.box, { width: d.box, height: d.box, backgroundColor: toneBg }]}>
        <Ionicons name="flame" size={d.icon} color={tone} />
      </View>
      {size !== 'sm' ? (
        <View style={[styles.badge, { backgroundColor: colors.text, borderColor: colors.surface }]}>
          <Text mono style={[styles.badgeText, { color: colors.background }]}>
            {days}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
});
