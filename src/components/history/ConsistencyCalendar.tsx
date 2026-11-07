import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { LocalDateString, UUID, WorkoutDetail } from '../../types/types';
import {
  buildMonthGrid,
  canGoToNextMonth,
  computeConsistency,
  CONSISTENCY_PERIOD_LABELS,
  CONSISTENCY_PERIODS,
  dayIntensity,
  firstDayOfMonth,
  groupActivityByDay,
  monthOf,
  shiftMonth,
  type ConsistencyPeriod,
  type Intensity,
  type MonthRef,
} from '../../utils/consistency';
import { toLocalDate } from '../../utils/dates';
import { formatKg } from '../../utils/format';
import { calculateSessionMetrics } from '../../utils/workoutMetrics';
import { useProfileStore } from '../../store/useProfileStore';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

/** gap-1.5 de v0. */
const GAP = 6;
/** Igual que v0: L M M J V S D. */
const WEEKDAY_LABELS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
type Level = 0 | 1 | 2 | 3;
/** v0 tiene 4 niveles (muted, primary/30, primary/60, primary). Se pliegan los 5 niveles de dayIntensity. */
const DISPLAY_LEVEL: Readonly<Record<Intensity, Level>> = { 0: 0, 1: 1, 2: 2, 3: 3, 4: 3 };
/** Opacidad (hex) del color de acento: 30 % y 60 %. */
const LEVEL_ALPHA: Readonly<Record<Level, string>> = { 0: '', 1: '4D', 2: '99', 3: '' };

interface CalendarSession {
  id: UUID;
  name: string;
  startedAt: string;
  day: LocalDateString;
  volumeKg: number;
  sets: number;
}

interface ConsistencyCalendarProps {
  trainingDays: readonly LocalDateString[];
  /** Sesiones ya cargadas (paginadas): dan el volumen del heatmap y el detalle de cada día. */
  workouts: readonly WorkoutDetail[];
  hasMore: boolean;
  onLoadMore: () => void;
  /** Cantidad de ejercicios con récord por sesión (insignia de PR). */
  recordCounts?: ReadonlyMap<UUID, number>;
  /** Avisa el mes que se está mirando (para el subtítulo "N sesiones en <mes>"). */
  onMonthChange?: (month: MonthRef) => void;
}

const monthLabel = ({ year, month }: MonthRef): string =>
  new Date(year, month, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

/** Heatmap mensual (panel de v0) con sus sesiones por día y, abajo, la constancia por período. */
export function ConsistencyCalendar({ trainingDays, workouts, hasMore, onLoadMore, recordCounts, onMonthChange }: ConsistencyCalendarProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const today = toLocalDate();
  const [period, setPeriod] = useState<ConsistencyPeriod>('3m');
  const [month, setMonth] = useState<MonthRef>(() => monthOf(today));
  const [selected, setSelected] = useState<LocalDateString | null>(null);

  const { trainedDays, totalDays, perWeek } = computeConsistency(trainingDays, period, today);
  const trained = useMemo(() => new Set(trainingDays), [trainingDays]);

  const sessions = useMemo<CalendarSession[]>(
    () =>
      workouts.map((w) => {
        const metrics = w.exercises.map((g) => calculateSessionMetrics(g.sets));
        return {
          id: w.id,
          name: w.splitDayName,
          startedAt: w.startedAt,
          day: toLocalDate(new Date(w.startedAt)),
          volumeKg: metrics.reduce((sum, m) => sum + m.totalVolumeKg, 0),
          sets: metrics.reduce((sum, m) => sum + m.workingSets, 0),
        };
      }),
    [workouts],
  );
  const activity = useMemo(() => groupActivityByDay(sessions, (iso) => toLocalDate(new Date(iso))), [sessions]);

  const grid = useMemo(() => buildMonthGrid(month, today), [month, today]);
  const maxVolumeKg = useMemo(() => {
    let max = 0;
    for (const row of grid) {
      for (const cell of row) if (cell.inMonth) max = Math.max(max, activity.get(cell.date)?.volumeKg ?? 0);
    }
    return max;
  }, [grid, activity]);

  // El mes (y el día elegido) puede ser más viejo que lo cargado: se sigue paginando hasta cubrirlo.
  const oldestLoaded = sessions.length > 0 ? sessions[sessions.length - 1]?.day : undefined;
  useEffect(() => {
    if (hasMore && (!oldestLoaded || oldestLoaded > firstDayOfMonth(month))) onLoadMore();
  }, [hasMore, oldestLoaded, month, onLoadMore]);

  useEffect(() => {
    onMonthChange?.(month);
  }, [month, onMonthChange]);

  const goTo = (delta: number) => {
    setMonth((m) => shiftMonth(m, delta));
    setSelected(null);
  };
  const daySessions = selected ? sessions.filter((s) => s.day === selected) : [];
  const selectedLoading = selected !== null && daySessions.length === 0 && hasMore;
  const levelColor = (level: Level) => (level > 0 ? `${colors.primary}${LEVEL_ALPHA[level]}` : colors.surfaceMuted);
  const canNext = canGoToNextMonth(month, today);

  return (
    <Card style={styles.panel}>
      <View style={styles.monthRow}>
        <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior" onPress={() => goTo(-1)} style={styles.navButton}>
          <Ionicons name="chevron-back" size={20} color={colors.textMuted} />
        </Pressable>
        <Text style={[styles.monthLabel, { color: colors.text }]} accessibilityLiveRegion="polite">
          {monthLabel(month)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          accessibilityState={{ disabled: !canNext }}
          disabled={!canNext}
          onPress={() => goTo(1)}
          style={[styles.navButton, !canNext && styles.disabled]}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={{ gap: GAP }}>
        <View style={[styles.row, { gap: GAP }]}>
          {WEEKDAY_LABELS.map((label, i) => (
            <Text key={i} style={[styles.weekday, { color: colors.textMuted }]}>
              {label}
            </Text>
          ))}
        </View>
        {grid.map((week) => (
          <View key={week[0]?.date} style={[styles.row, { gap: GAP }]}>
            {week.map((cell) => {
              if (!cell.inMonth) return <View key={cell.date} style={styles.cell} />;
              const isTrained = trained.has(cell.date);
              // Un día entrenado cuyo detalle todavía no se cargó cuenta como 1 sesión.
              const known = activity.get(cell.date);
              const level = DISPLAY_LEVEL[dayIntensity(known ?? (isTrained ? { sessions: 1, volumeKg: 0 } : undefined), maxVolumeKg)];
              const isSelected = selected === cell.date;
              const isToday = cell.date === today;
              const day = Number(cell.date.slice(8));
              return (
                <Pressable
                  key={cell.date}
                  disabled={cell.future}
                  onPress={() => setSelected(isSelected ? null : cell.date)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: cell.future }}
                  accessibilityLabel={`${day} de ${monthLabel(month)}: ${isTrained ? 'entrenaste' : 'descanso'}`}
                  style={({ pressed }) => [
                    styles.cell,
                    { backgroundColor: levelColor(level), opacity: cell.future ? 0.3 : 1 },
                    pressed && styles.pressed,
                  ]}
                >
                  {/* ring-2 con ring-offset-2 de v0: aro 2 px, separado 2 px de la celda. */}
                  {(isSelected || isToday) && (
                    <View pointerEvents="none" style={[styles.ring, { borderColor: isSelected ? colors.primary : colors.text }]} />
                  )}
                  <Text mono style={[styles.dayNumber, { color: level >= 2 ? colors.primaryText : colors.text }]}>
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={[styles.caption, { color: colors.textMuted }]}>Menos</Text>
        {([0, 1, 2, 3] as const).map((level) => (
          <View key={level} style={[styles.legendDot, { backgroundColor: levelColor(level) }]} />
        ))}
        <Text style={[styles.caption, { color: colors.textMuted }]}>Más</Text>
      </View>

      {selected && (
        <View style={[styles.extra, { borderTopColor: colors.border }]}>
          <Text style={[styles.dayTitle, { color: colors.text }]}>
            {new Date(`${selected}T12:00:00`).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
          {daySessions.length === 0 ? (
            <Text style={[styles.captionMd, { color: colors.textMuted }]}>
              {selectedLoading ? 'Cargando sesiones…' : trained.has(selected) ? 'No se encontraron sesiones de ese día.' : 'Día de descanso.'}
            </Text>
          ) : (
            daySessions.map((s) => {
              const prs = recordCounts?.get(s.id) ?? 0;
              return (
                <Pressable
                  key={s.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.name}. Ver detalle`}
                  onPress={() => router.push({ pathname: '/session/[id]', params: { id: s.id } })}
                  style={[styles.sessionRow, { backgroundColor: colors.surfaceMuted }]}
                >
                  <View style={styles.sessionText}>
                    <Text style={[styles.sessionName, { color: colors.text }]} numberOfLines={1}>
                      {s.name}
                    </Text>
                    <Text mono style={[styles.captionMd, { color: colors.textMuted }]}>
                      {s.sets} series · {formatKg(s.volumeKg, unit)}
                    </Text>
                  </View>
                  {prs > 0 && (
                    <View style={[styles.prBadge, { backgroundColor: colors.successMuted }]}>
                      <Ionicons name="trophy" size={14} color={colors.success} />
                      <Text mono style={[styles.prText, { color: colors.success }]}>
                        {prs} {prs === 1 ? 'PR' : 'PRs'}
                      </Text>
                    </View>
                  )}
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </Pressable>
              );
            })
          )}
        </View>
      )}

      {/* Secundario (no está en v0, se conserva): constancia por período. */}
      <View style={[styles.extra, { borderTopColor: colors.border }]}>
        <Text style={[styles.dayTitle, { color: colors.text, textTransform: 'none' }]}>Constancia</Text>
        <View style={styles.chips}>
          {CONSISTENCY_PERIODS.map((p) => (
            <Chip key={p} label={CONSISTENCY_PERIOD_LABELS[p]} selected={p === period} onPress={() => setPeriod(p)} />
          ))}
        </View>
        <Text
          mono
          style={[styles.metric, { color: colors.text }]}
          accessibilityLabel={`Entrenaste ${trainedDays} de los últimos ${totalDays} días, ${perWeek.toLocaleString('es-AR')} veces por semana en promedio.`}
        >
          {trainedDays}/{totalDays} días · {perWeek.toLocaleString('es-AR')}×/semana
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metric: { fontSize: fontSize.sm, fontWeight: '700' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  monthLabel: { fontSize: fontSize.md, fontWeight: '700', textTransform: 'capitalize' },
  navButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  disabled: { opacity: 0.3 },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600', paddingBottom: spacing.xs },
  cell: { flex: 1, aspectRatio: 1, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  pressed: { transform: [{ scale: 0.9 }] },
  ring: { position: 'absolute', top: -4, left: -4, right: -4, bottom: -4, borderRadius: 12, borderWidth: 2 },
  dayNumber: { fontSize: fontSize.xs, fontWeight: '600' },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: spacing.md },
  legendDot: { width: 12, height: 12, borderRadius: 4 },
  caption: { fontSize: 11 },
  captionMd: { fontSize: fontSize.xs },
  extra: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: spacing.md, paddingTop: spacing.md, gap: spacing.sm },
  dayTitle: { fontSize: fontSize.sm, fontWeight: '700', textTransform: 'capitalize' },
  sessionRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  sessionText: { flex: 1, gap: 2 },
  sessionName: { fontSize: fontSize.sm, fontWeight: '700' },
  prBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  prText: { fontSize: fontSize.xs, fontWeight: '700' },
});
