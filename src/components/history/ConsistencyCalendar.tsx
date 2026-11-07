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

const GAP = 4;
const CELL_HEIGHT = 44;
const WEEKDAY_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
/** Opacidad (hex) del color de acento por intensidad 1–4. */
const INTENSITY_ALPHA: Readonly<Record<Intensity, string>> = { 0: '', 1: '55', 2: '88', 3: 'BB', 4: 'FF' };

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
}

const monthLabel = ({ year, month }: MonthRef): string =>
  new Date(year, month, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

/** Constancia: métricas por período y heatmap mensual con sus sesiones por día. */
export function ConsistencyCalendar({ trainingDays, workouts, hasMore, onLoadMore, recordCounts }: ConsistencyCalendarProps) {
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

  const goTo = (delta: number) => {
    setMonth((m) => shiftMonth(m, delta));
    setSelected(null);
  };
  const daySessions = selected ? sessions.filter((s) => s.day === selected) : [];
  const selectedLoading = selected !== null && daySessions.length === 0 && hasMore;

  return (
    <Card>
      <Text style={[styles.title, { color: colors.text }]}>Constancia</Text>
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

      <View style={styles.monthRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes anterior"
          onPress={() => goTo(-1)}
          style={styles.navButton}
        >
          <Ionicons name="chevron-back" size={20} color={colors.text} />
        </Pressable>
        <Text style={[styles.monthLabel, { color: colors.text }]} accessibilityLiveRegion="polite">
          {monthLabel(month)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Mes siguiente"
          accessibilityState={{ disabled: !canGoToNextMonth(month, today) }}
          disabled={!canGoToNextMonth(month, today)}
          onPress={() => goTo(1)}
          style={[styles.navButton, !canGoToNextMonth(month, today) && styles.disabled]}
        >
          <Ionicons name="chevron-forward" size={20} color={colors.text} />
        </Pressable>
      </View>

      <View style={{ gap: GAP }}>
        <View style={[styles.row, { gap: GAP }]}>
          {WEEKDAY_LABELS.map((label) => (
            <Text key={label} style={[styles.weekday, { color: colors.textMuted }]}>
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
              const level = dayIntensity(known ?? (isTrained ? { sessions: 1, volumeKg: 0 } : undefined), maxVolumeKg);
              const isSelected = selected === cell.date;
              const day = Number(cell.date.slice(8));
              return (
                <Pressable
                  key={cell.date}
                  disabled={cell.future}
                  onPress={() => setSelected(isSelected ? null : cell.date)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected, disabled: cell.future }}
                  accessibilityLabel={`${day} de ${monthLabel(month)}: ${isTrained ? 'entrenaste' : 'descanso'}`}
                  style={[
                    styles.cell,
                    {
                      backgroundColor: level > 0 ? `${colors.primary}${INTENSITY_ALPHA[level]}` : colors.surfaceMuted,
                      borderColor: isSelected ? colors.text : cell.date === today ? colors.primary : 'transparent',
                      opacity: cell.future ? 0.35 : 1,
                    },
                  ]}
                >
                  <Text
                    mono
                    style={[styles.dayNumber, { color: level >= 3 ? colors.primaryText : colors.text }]}
                  >
                    {day}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={styles.legend}>
        <Text style={[styles.caption, { color: colors.textMuted }]}>Menos</Text>
        {([0, 1, 2, 3, 4] as const).map((level) => (
          <View
            key={level}
            style={[
              styles.legendDot,
              { backgroundColor: level > 0 ? `${colors.primary}${INTENSITY_ALPHA[level]}` : colors.surfaceMuted },
            ]}
          />
        ))}
        <Text style={[styles.caption, { color: colors.textMuted }]}>Más</Text>
      </View>

      {selected && (
        <View style={[styles.daySection, { borderTopColor: colors.border }]}>
          <Text style={[styles.dayTitle, { color: colors.text }]}>
            {new Date(`${selected}T12:00:00`).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}
          </Text>
          {daySessions.length === 0 ? (
            <Text style={[styles.caption, { color: colors.textMuted }]}>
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
                    <Text mono style={[styles.caption, { color: colors.textMuted }]}>
                      {s.sets} series · {formatKg(s.volumeKg, unit)}
                    </Text>
                  </View>
                  {prs > 0 && (
                    <View style={[styles.prBadge, { backgroundColor: colors.primaryMuted }]}>
                      <Ionicons name="trophy" size={12} color={colors.primaryStrong} />
                      <Text mono style={[styles.prText, { color: colors.primaryStrong }]}>
                        {prs} PR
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
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.md, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metric: { fontSize: fontSize.sm, fontWeight: '700' },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  monthLabel: { fontSize: fontSize.md, fontWeight: '700', textTransform: 'capitalize' },
  navButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.3 },
  row: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '600' },
  cell: {
    flex: 1,
    height: CELL_HEIGHT,
    borderRadius: radius.sm,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayNumber: { fontSize: fontSize.xs, fontWeight: '700' },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs },
  legendDot: { width: 12, height: 12, borderRadius: 3 },
  caption: { fontSize: 11 },
  daySection: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.md, gap: spacing.sm },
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
  prBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 },
  prText: { fontSize: 11, fontWeight: '700' },
});
