import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '../../theme/theme';
import { Text } from './Text';

interface StatTileProps {
  label: string;
  value: string;
  unit?: string;
  icon?: ComponentProps<typeof Ionicons>['name'];
  /** Tendencia en verde (ej. "+6,2%"). */
  trend?: string;
}

/** Tile de métrica de v0: fondo apagado, etiqueta con ícono, valor grande y tendencia. */
export function StatTile({ label, value, unit, icon, trend }: StatTileProps) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}>
      <View style={styles.labelRow}>
        {icon ? <Ionicons name={icon} size={14} color={colors.textMuted} /> : null}
        <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      </View>
      <Text mono style={[styles.value, { color: colors.text }]}>
        {value}
        {unit ? <Text style={[styles.unit, { color: colors.textMuted }]}> {unit}</Text> : null}
      </Text>
      {trend ? (
        <Text mono style={[styles.trend, { color: colors.success }]}>
          {trend}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  label: { fontSize: 11, fontWeight: '500' },
  value: { fontSize: 20, lineHeight: 22, fontWeight: '700' },
  unit: { fontSize: 12, fontWeight: '600' },
  trend: { fontSize: 11, fontWeight: '600' },
});
