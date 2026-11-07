import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '../../theme/theme';
import type { WeightUnit } from '../../types/types';
import { toDisplayWeight } from '../../utils/units';
import { trendPercent, type WeekStats } from '../../utils/weeklyStats';
import { SectionTitle } from '../ui/SectionTitle';
import { StatTile } from '../ui/StatTile';
import { Text } from '../ui/Text';

/** 24310 → "24.310" (formato es-AR, sin decimales). */
function formatThousands(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** 4:18 (horas:minutos) como en v0; menos de una hora → minutos. */
function formatTime(minutes: number): { value: string; unit: string } {
  if (minutes < 60) return { value: String(minutes), unit: 'min' };
  return { value: `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`, unit: 'h' };
}

/** "+6,2%" / "−3%" sin espacio, como en v0. null si no hay tendencia que mostrar. */
function percentLabel(current: number, previous: number | undefined): string | undefined {
  if (previous === undefined) return undefined;
  const pct = trendPercent(current, previous);
  if (pct === null || pct === 0) return undefined;
  const abs = Math.abs(pct).toLocaleString('es-AR', { maximumFractionDigits: 1 });
  return `${pct > 0 ? '+' : '−'}${abs}%`;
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
      {weeks.map((w, i) => (
        <View key={w.weekStart} style={styles.barSlot}>
          <View
            style={[
              styles.bar,
              {
                height: Math.max(4, Math.round((w.volumeKg / max) * 64)),
                backgroundColor: i === weeks.length - 1 ? colors.primary : colors.surfaceMuted,
              },
            ]}
          />
        </View>
      ))}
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

/** "Resumen semanal" de v0: tres tiles (Volumen, Sesiones, Tiempo) y las barras de las últimas semanas. */
export function WeeklySummary({ weeks, weightUnit, sessionGoal }: WeeklySummaryProps) {
  const { colors } = useTheme();
  const current = weeks[weeks.length - 1];
  const previous = weeks[weeks.length - 2];
  if (!current) return null;

  const sessionsDiff = previous ? current.sessions - previous.sessions : 0;
  const time = formatTime(current.minutes);

  return (
    <View>
      <SectionTitle action={<Text style={[styles.action, { color: colors.textMuted }]}>Esta semana</Text>}>
        Resumen semanal
      </SectionTitle>
      <View style={[styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={styles.tiles}>
          <StatTile
            icon="bar-chart-outline"
            label="Volumen"
            value={formatThousands(toDisplayWeight(current.volumeKg, weightUnit))}
            unit={weightUnit}
            trend={percentLabel(current.volumeKg, previous?.volumeKg)}
          />
          <StatTile
            icon="barbell-outline"
            label="Sesiones"
            value={String(current.sessions)}
            unit={sessionGoal ? `/${sessionGoal}` : undefined}
            trend={sessionsDiff !== 0 ? `${sessionsDiff > 0 ? '+' : '−'}${Math.abs(sessionsDiff)}` : undefined}
          />
          <StatTile icon="time-outline" label="Tiempo" value={time.value} unit={time.unit} />
        </View>
        <VolumeBars weeks={weeks} />
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Volumen de las últimas {weeks.length} semanas
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: radius.lg, borderWidth: 1, padding: spacing.md },
  action: { fontSize: 12 },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 64, marginTop: spacing.md },
  barSlot: { flex: 1, justifyContent: 'flex-end' },
  bar: { width: '100%', borderRadius: 4 },
  caption: { fontSize: 11, textAlign: 'center', marginTop: 4 },
});
