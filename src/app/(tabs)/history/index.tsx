import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { ConsistencyCalendar } from '../../../components/history/ConsistencyCalendar';
import { StreakCard } from '../../../components/history/StreakCard';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { StateView } from '../../../components/ui/StateView';
import { useHistoryStore } from '../../../store/useHistoryStore';
import { useProfileStore } from '../../../store/useProfileStore';
import { fontSize, spacing, useTheme } from '../../../theme/theme';
import type { WorkoutDetail } from '../../../types/types';
import { formatKg, formatShortDate, minutesBetween } from '../../../utils/format';
import { toLocalDate } from '../../../utils/dates';
import { computeStreak } from '../../../utils/streak';
import { calculateSessionMetrics } from '../../../utils/workoutMetrics';
import { Text } from '../../../components/ui/Text';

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
  const deleteWorkout = useHistoryStore((s) => s.deleteWorkout);
  const deleteAllWorkouts = useHistoryStore((s) => s.deleteAllWorkouts);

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
    return (
      <Card
        onPress={() => router.push({ pathname: '/session/[id]', params: { id: item.id } })}
        accessibilityLabel={`${item.splitDayName}, ${formatShortDate(item.startedAt)}. Ver detalle`}
      >
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {item.splitDayName}
          </Text>
          <Text style={[styles.date, { color: colors.textMuted }]}>{formatShortDate(item.startedAt)}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Borrar sesión ${item.splitDayName}`}
            hitSlop={8}
            onPress={() => setToDelete(item)}
          >
            <Ionicons name="trash-outline" size={18} color={colors.textMuted} />
          </Pressable>
        </View>
        <View style={styles.stats}>
          <Stat label="Duración" value={`${minutes} min`} />
          <Stat label="Series" value={String(workingSets)} />
          <Stat label="Volumen" value={formatKg(volumeKg, unit)} />
        </View>
        <Text style={[styles.exercises, { color: colors.textMuted }]} numberOfLines={2}>
          {item.exercises.map((g) => g.exercise.name).join(' · ')}
        </Text>
      </Card>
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
        onEndReached={() => void loadMore()}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          workouts.length > 0 ? (
            <View style={styles.listHeader}>
              <StreakCard streak={computeStreak(trainingDays, toLocalDate())} />
              <ConsistencyCalendar trainingDays={trainingDays} />
              <Card onPress={() => router.push('/ranks')} accessibilityLabel="Rangos de fuerza. Ver tu nivel en cada ejercicio y músculo">
                <View style={styles.header}>
                  <Ionicons name="shield-half-outline" size={22} color={colors.primary} />
                  <View style={styles.rankText}>
                    <Text style={[styles.title, { color: colors.text }]}>Rangos de fuerza</Text>
                    <Text style={[styles.date, { color: colors.textMuted }]}>Tu nivel en cada ejercicio y músculo</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </View>
              </Card>
              {error && <Text style={[styles.exercises, { color: colors.danger }]}>{error}</Text>}
              <Button
                title="Borrar historial"
                icon="trash-outline"
                variant="secondary"
                onPress={() => setToDelete('all')}
                style={styles.clearAll}
              />
            </View>
          ) : null
        }
        ListFooterComponent={isLoadingMore ? <ActivityIndicator color={colors.primary} /> : null}
        ListEmptyComponent={
          isLoading ? null : error ? (
            <StateView
              icon="alert-circle-outline"
              title="No se pudo cargar el historial"
              message={error}
              actionLabel="Reintentar"
              onAction={refresh}
            />
          ) : (
            <StateView
              icon="time-outline"
              title="Todavía no hay entrenamientos"
              message="Cuando finalices tu primera sesión la vas a ver acá."
            />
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

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  listHeader: { gap: spacing.sm },
  rankText: { flex: 1 },
  clearAll: { alignSelf: 'flex-end' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flex: 1, fontSize: fontSize.lg, fontWeight: '700' },
  date: { fontSize: fontSize.sm, textTransform: 'capitalize' },
  stats: { flexDirection: 'row', gap: spacing.lg },
  stat: { gap: 2 },
  statValue: { fontSize: fontSize.md, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: fontSize.xs },
  exercises: { fontSize: fontSize.sm },
});
