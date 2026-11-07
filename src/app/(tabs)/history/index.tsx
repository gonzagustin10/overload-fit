import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState, type ComponentProps } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { ConsistencyCalendar } from '../../../components/history/ConsistencyCalendar';
import { EmptyHistory } from '../../../components/history/EmptyHistory';
import { StreakCard } from '../../../components/history/StreakCard';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { SectionTitle } from '../../../components/ui/SectionTitle';
import { StateView } from '../../../components/ui/StateView';
import { Text } from '../../../components/ui/Text';
import { useSessionRecords } from '../../../hooks/useSessionRecords';
import { useHistoryStore } from '../../../store/useHistoryStore';
import { useProfileStore } from '../../../store/useProfileStore';
import { fontSize, radius, spacing, useTheme } from '../../../theme/theme';
import type { WorkoutDetail } from '../../../types/types';
import { countTrainingDaysInMonth, monthOf, type MonthRef } from '../../../utils/consistency';
import { toLocalDate } from '../../../utils/dates';
import { formatKg, formatShortDate, minutesBetween } from '../../../utils/format';
import { capitalizeDate, formatMinutes } from '../../../utils/historyFormat';
import { computeStreak } from '../../../utils/streak';
import { calculateSessionMetrics } from '../../../utils/workoutMetrics';

function summarize(workout: WorkoutDetail) {
  let workingSets = 0;
  let volumeKg = 0;
  for (const group of workout.exercises) {
    const metrics = calculateSessionMetrics(group.sets);
    workingSets += metrics.workingSets;
    volumeKg += metrics.totalVolumeKg;
  }
  return {
    workingSets,
    volumeKg,
    minutes: workout.finishedAt ? minutesBetween(workout.startedAt, workout.finishedAt) : 0,
  };
}

/** Botón "Importar" del encabezado (h-11, ícono 16, texto 14 semibold naranja). */
function ImportAction() {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Importar historial desde otra app"
      onPress={() => router.push('/import')}
      style={({ pressed }) => [styles.importAction, pressed && { opacity: 0.6 }]}
    >
      <Ionicons name="cloud-upload-outline" size={16} color={colors.primary} />
      <Text style={[styles.importText, { color: colors.primary }]}>Importar</Text>
    </Pressable>
  );
}

export default function HistoryScreen() {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const workouts = useHistoryStore((s) => s.workouts);
  const trainingDays = useHistoryStore((s) => s.trainingDays);
  const isLoading = useHistoryStore((s) => s.isLoading);
  const isLoadingMore = useHistoryStore((s) => s.isLoadingMore);
  const error = useHistoryStore((s) => s.error);
  const refresh = useHistoryStore((s) => s.refresh);
  const loadMore = useHistoryStore((s) => s.loadMore);
  const hasMore = useHistoryStore((s) => s.hasMore);
  const deleteWorkout = useHistoryStore((s) => s.deleteWorkout);
  const deleteAllWorkouts = useHistoryStore((s) => s.deleteAllWorkouts);

  // Récords por sesión: el historial de cada ejercicio se pide una vez y se reutiliza mientras no cambie.
  const recordsSignature = `${trainingDays.length}:${trainingDays[trainingDays.length - 1] ?? ''}:${workouts[0]?.id ?? ''}`;
  const sessionRecords = useSessionRecords(workouts, recordsSignature);
  const recordCounts = useMemo(() => new Map([...sessionRecords].map(([id, byExercise]) => [id, byExercise.size])), [sessionRecords]);
  const handleLoadMore = useCallback(() => void loadMore(), [loadMore]);

  // Subtítulo "N sesiones en <mes>": sigue al mes que se mira en el calendario.
  const today = toLocalDate();
  const [month, setMonth] = useState<MonthRef>(() => monthOf(today));
  const monthCount = countTrainingDaysInMonth(trainingDays, month, today);
  const monthName = new Date(month.year, month.month, 1).toLocaleDateString('es-AR', { month: 'long' });
  const subtitle = `${monthCount} ${monthCount === 1 ? 'sesión' : 'sesiones'} en ${monthName}`;

  /** Sesión a borrar, o 'all' para borrar todo el historial. */
  const [toDelete, setToDelete] = useState<WorkoutDetail | 'all' | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await (toDelete === 'all' ? deleteAllWorkouts() : deleteWorkout(toDelete.id));
    } catch {
      // El error queda en el store y se muestra arriba de la lista.
    } finally {
      setIsDeleting(false);
      setToDelete(null);
    }
  };

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const renderWorkout = ({ item }: { item: WorkoutDetail }) => {
    const { workingSets, volumeKg, minutes } = summarize(item);
    const prs = recordCounts.get(item.id) ?? 0;
    return (
      <View style={styles.item}>
        <Card
          style={styles.panel}
          onPress={() => router.push({ pathname: '/session/[id]', params: { id: item.id } })}
          accessibilityLabel={`${item.splitDayName}, ${formatShortDate(item.startedAt)}. Ver detalle`}
        >
          <View style={styles.header}>
            <View style={styles.headerText}>
              <Text style={[styles.date, { color: colors.textMuted }]}>{capitalizeDate(formatShortDate(item.startedAt))}</Text>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
                {item.splitDayName}
              </Text>
            </View>
            {prs > 0 && (
              <View
                style={[styles.prBadge, { backgroundColor: colors.successMuted }]}
                accessible
                accessibilityLabel={`${prs} ${prs === 1 ? 'ejercicio con récord' : 'ejercicios con récord'}`}
              >
                <Ionicons name="trophy" size={14} color={colors.success} />
                <Text mono style={[styles.prText, { color: colors.success }]}>
                  {prs} {prs === 1 ? 'PR' : 'PRs'}
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Borrar sesión ${item.splitDayName}`}
              hitSlop={12}
              onPress={() => setToDelete(item)}
              style={styles.iconButton}
            >
              <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
            </Pressable>
          </View>
          <View style={styles.stats}>
            <Stat icon="time-outline" label="Duración" value={formatMinutes(minutes)} />
            <Stat icon="barbell-outline" label="Volumen" value={formatKg(volumeKg, unit)} />
            <Stat icon="layers-outline" label="Series" value={`${workingSets} series`} />
          </View>
          <Text style={[styles.exercises, { color: colors.text }]} numberOfLines={1}>
            {item.exercises.map((g) => g.exercise.name).join(' · ')}
          </Text>
        </Card>
      </View>
    );
  };

  return (
    <>
      <FlatList
        data={workouts}
        keyExtractor={(w) => w.id}
        renderItem={renderWorkout}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refresh} />}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <>
            <ScreenHeader title="Historial" subtitle={subtitle} action={<ImportAction />} />
            <View style={styles.headerBlock}>
              <StreakCard streak={computeStreak(trainingDays, today)} />
              {error && workouts.length > 0 && <Text style={[styles.exercises, { color: colors.danger }]}>{error}</Text>}
              <ConsistencyCalendar
                trainingDays={trainingDays}
                workouts={workouts}
                hasMore={hasMore}
                onLoadMore={handleLoadMore}
                recordCounts={recordCounts}
                onMonthChange={setMonth}
              />
              <View>
                <SectionTitle>Sesiones recientes</SectionTitle>
              </View>
            </View>
          </>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {isLoadingMore && <ActivityIndicator color={colors.primary} />}
            {/* Secundario (no está en v0, se conserva): rangos y borrar historial. */}
            <Card onPress={() => router.push('/ranks')} accessibilityLabel="Rangos de fuerza. Ver tu nivel en cada ejercicio y músculo">
              <View style={styles.header}>
                <View style={[styles.rankIcon, { backgroundColor: colors.primaryMuted }]}>
                  <Ionicons name="shield-half-outline" size={22} color={colors.primaryStrong} />
                </View>
                <View style={styles.headerText}>
                  <Text style={[styles.title, { color: colors.text }]}>Rangos de fuerza</Text>
                  <Text style={[styles.caption, { color: colors.textMuted }]}>Tu nivel en cada ejercicio y músculo</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </View>
            </Card>
            {workouts.length > 0 && (
              <Button
                title="Borrar historial"
                icon="trash-outline"
                variant="secondary"
                onPress={() => setToDelete('all')}
                style={styles.clearAll}
              />
            )}
          </View>
        }
        ListEmptyComponent={
          isLoading ? null : error ? (
            <View style={styles.item}>
              <StateView
                icon="alert-circle-outline"
                title="No se pudo cargar el historial"
                message={error}
                actionLabel="Reintentar"
                onAction={refresh}
              />
            </View>
          ) : (
            <View style={styles.item}>
              <EmptyHistory onImport={() => router.push('/import')} />
            </View>
          )
        }
      />
      <ConfirmDialog
        visible={toDelete !== null}
        title={toDelete === 'all' ? '¿Borrar todo el historial?' : '¿Borrar esta sesión?'}
        message={
          toDelete === 'all'
            ? 'Se borran todas tus sesiones registradas, también de la nube si tenés cuenta. Las sugerencias de peso vuelven a empezar de cero. No se puede deshacer.'
            : `${toDelete?.splitDayName ?? ''} del ${toDelete ? formatShortDate(toDelete.startedAt) : ''}. Las sugerencias de peso pasan a basarse en la sesión anterior. No se puede deshacer.`
        }
        confirmLabel="Borrar"
        confirmVariant="danger"
        loading={isDeleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setToDelete(null)}
      />
    </>
  );
}

function Stat({ icon, label, value }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <Text mono style={[styles.statValue, { color: colors.textMuted }]}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: spacing.xl, flexGrow: 1 },
  /** space-y-5 px-4 de v0. */
  headerBlock: { paddingHorizontal: spacing.lg, gap: 20 },
  /** space-y-2.5 entre sesiones. */
  item: { paddingHorizontal: spacing.lg, paddingBottom: 10 },
  panel: { gap: 0 },
  footer: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
  importAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm, borderRadius: radius.md },
  importText: { fontSize: fontSize.sm, fontWeight: '600' },
  rankIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  clearAll: { alignSelf: 'flex-end' },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  headerText: { flex: 1, minWidth: 0 },
  iconButton: { width: 24, height: 28, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: fontSize.md, fontWeight: '700' },
  date: { fontSize: fontSize.xs, fontWeight: '600' },
  stats: { flexDirection: 'row', gap: spacing.lg, marginTop: spacing.sm },
  stat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: { fontSize: fontSize.xs, fontWeight: '500' },
  exercises: { fontSize: 13, marginTop: spacing.sm },
  caption: { fontSize: fontSize.sm },
  prBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  prText: { fontSize: fontSize.xs, fontWeight: '700' },
});
