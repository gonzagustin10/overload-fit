import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import type { WeightUnit } from '../../types/types';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { formatKg } from '../../utils/format';
import { formatTrend, trendPercent, type WeekStats } from '../../utils/weeklyStats';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')} h` : `${m} min`;
}

function StatTile({
  icon,
  label,
  value,
  suffix,
  trend,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  /** "/5" junto al valor (meta semanal). */
  suffix?: string;
  /** Variación vs la semana anterior; null la oculta. */
  trend: number | null;
}) {
  const { colors } = useTheme();
  const trendColor = trend === null ? colors.textMuted : trend > 0 ? colors.success : trend < 0 ? colors.danger : colors.textMuted;
  return (
    <View
      style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}
      accessible
      accessibilityLabel={`${label}: ${value}${suffix ?? ''}${trend !== null ? `, ${formatTrend(trend)} frente a la semana anterior` : ''}`}
    >
      <View style={styles.tileTop}>
        <Ionicons name={icon} size={16} color={colors.primary} />
        {trend !== null && (
          <Text mono style={[styles.trend, { color: trendColor }]} numberOfLines={1}>
            {formatTrend(trend)}
          </Text>
        )}
      </View>
      <Text mono style={[styles.tileValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
        {suffix ? <Text mono style={[styles.suffix, { color: colors.textMuted }]}>{suffix}</Text> : null}
      </Text>
      <Text style={[styles.tileLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

function VolumeBars({ weeks }: { weeks: readonly WeekStats[] }) {
  const { colors } = useTheme();
  const max = Math.max(...weeks.map((w) => w.volumeKg), 1);
  return (
    <View
      style={styles.bars}
      accessible
      accessibilityLabel={`Volumen de las últimas ${weeks.length} semanas: ${weeks.map((w) => Math.round(w.volumeKg)).join(', ')} kg`}
    >
      {weeks.map((w, i) => {
        const isCurrent = i === weeks.length - 1;
        return (
          <View key={w.weekStart} style={styles.barSlot}>
            <View
              style={[
                styles.bar,
                {
                  height: Math.max(4, Math.round((w.volumeKg / max) * 64)),
                  backgroundColor: isCurrent ? colors.primary : colors.border,
                },
              ]}
            />
          </View>
        );
      })}
    </View>
  );
}

interface WeeklySummaryProps {
  /** Semanas de la más vieja a la actual (la última es la semana en curso). */
  weeks: readonly WeekStats[];
  weightUnit: WeightUnit;
  /** Meta de sesiones por semana; null/0 = sin meta (solo se muestra el número). */
  sessionGoal: number | null;
}

/** Tiles de Volumen / Sesiones / Tiempo con tendencia vs la semana anterior y barras de 6 semanas. */
export function WeeklySummary({ weeks, weightUnit, sessionGoal }: WeeklySummaryProps) {
  const { colors } = useTheme();
  const current = weeks[weeks.length - 1];
  const previous = weeks[weeks.length - 2];
  if (!current) return null;

  const trendOf = (pick: (w: WeekStats) => number): number | null =>
    previous ? trendPercent(pick(current), pick(previous)) : null;

  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Resumen semanal</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>Esta semana</Text>
      </View>
      <Card>
        <View style={styles.tiles}>
          <StatTile icon="barbell-outline" label="Volumen" value={formatKg(current.volumeKg, weightUnit)} trend={trendOf((w) => w.volumeKg)} />
          <StatTile
            icon="albums-outline"
            label="Sesiones"
            value={String(current.sessions)}
            suffix={sessionGoal ? `/${sessionGoal}` : undefined}
            trend={trendOf((w) => w.sessions)}
          />
          <StatTile icon="time-outline" label="Tiempo" value={formatMinutes(current.minutes)} trend={trendOf((w) => w.minutes)} />
        </View>
        <VolumeBars weeks={weeks} />
        <Text style={[styles.chartCaption, { color: colors.textMuted }]}>Volumen de las últimas {weeks.length} semanas</Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: { flex: 1, gap: 2, borderRadius: radius.md, padding: spacing.md },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  trend: { fontSize: 10, fontWeight: '700', flexShrink: 1 },
  tileValue: { fontSize: fontSize.md, fontWeight: '700' },
  suffix: { fontSize: fontSize.xs, fontWeight: '400' },
  tileLabel: { fontSize: 11 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, height: 64, marginTop: spacing.md },
  barSlot: { flex: 1, justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 4 },
  chartCaption: { fontSize: 11, textAlign: 'center', marginTop: spacing.xs },
});
