import { useState } from 'react';
import { ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import type { LocalDateString } from '../../types/types';
import {
  computeConsistency,
  CONSISTENCY_PERIOD_LABELS,
  CONSISTENCY_PERIODS,
  type ConsistencyPeriod,
} from '../../utils/consistency';
import { toLocalDate } from '../../utils/dates';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

const GAP = 3;
const MAX_CELL = 18;
const MIN_CELL = 6;
const LABELS_WIDTH = 16;
const WEEKDAY_LABELS = ['L', '', 'X', '', 'V', '', ''];

/** Mapa de calor de días entrenados (columnas = semanas, filas = lunes a domingo). */
export function ConsistencyCalendar({ trainingDays }: { trainingDays: readonly LocalDateString[] }) {
  const { colors } = useTheme();
  const [period, setPeriod] = useState<ConsistencyPeriod>('3m');
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  const { weeks, trainedDays, totalDays, perWeek } = computeConsistency(trainingDays, period, toLocalDate());
  const fit = Math.floor((width - LABELS_WIDTH - GAP * weeks.length) / Math.max(1, weeks.length));
  const cell = Math.min(MAX_CELL, Math.max(MIN_CELL, fit));

  return (
    <Card>
      <Text style={[styles.title, { color: colors.text }]}>Constancia</Text>
      <View style={styles.chips}>
        {CONSISTENCY_PERIODS.map((p) => (
          <Chip key={p} label={CONSISTENCY_PERIOD_LABELS[p]} selected={p === period} onPress={() => setPeriod(p)} />
        ))}
      </View>
      <Text mono style={[styles.metric, { color: colors.text }]}>
        {trainedDays}/{totalDays} días · {perWeek.toLocaleString('es-AR')}×/semana
      </Text>

      <View
        onLayout={onLayout}
        accessible
        accessibilityLabel={`Entrenaste ${trainedDays} de los últimos ${totalDays} días, ${perWeek.toLocaleString('es-AR')} veces por semana en promedio.`}
      >
        {width > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.grid}>
            <View style={[styles.weekdayLabels, { gap: GAP }]}>
              {WEEKDAY_LABELS.map((label, i) => (
                <Text key={i} style={[styles.weekday, { height: cell, lineHeight: cell, color: colors.textMuted }]}>
                  {label}
                </Text>
              ))}
            </View>
            {weeks.map((week) => (
              <View key={week[0]?.date} style={{ gap: GAP, marginRight: GAP }}>
                {week.map((day) => (
                  <View
                    key={day.date}
                    style={{
                      width: cell,
                      height: cell,
                      borderRadius: cell / 4,
                      backgroundColor: day.outside ? 'transparent' : day.trained ? colors.primary : colors.surfaceMuted,
                    }}
                  />
                ))}
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <View style={styles.legend}>
        <View style={[styles.legendDot, { backgroundColor: colors.primary }]} />
        <Text style={[styles.caption, { color: colors.textMuted }]}>Entrenó</Text>
        <View style={[styles.legendDot, { backgroundColor: colors.surfaceMuted }]} />
        <Text style={[styles.caption, { color: colors.textMuted }]}>Descanso</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.md, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metric: { fontSize: fontSize.sm, fontWeight: '700' },
  grid: { flexDirection: 'row' },
  weekdayLabels: { width: LABELS_WIDTH },
  weekday: { fontSize: 11, fontWeight: '600' },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs },
  legendDot: { width: 10, height: 10, borderRadius: 3, marginLeft: spacing.sm },
  caption: { fontSize: 11 },
});
