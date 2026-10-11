import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Card } from '../../../components/ui/Card';
import { StateView } from '../../../components/ui/StateView';
import { useHistoryStore } from '../../../store/useHistoryStore';
import { fontSize, spacing, useTheme } from '../../../theme/theme';
import type { WorkoutDetail } from '../../../types/types';
import { formatKg, formatShortDate, minutesBetween } from '../../../utils/format';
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

export default function HistoryScreen() {
  const { colors } = useTheme();
  const workouts = useHistoryStore((s) => s.workouts);
  const isLoading = useHistoryStore((s) => s.isLoading);
  const isLoadingMore = useHistoryStore((s) => s.isLoadingMore);
  const error = useHistoryStore((s) => s.error);
  const refresh = useHistoryStore((s) => s.refresh);
  const loadMore = useHistoryStore((s) => s.loadMore);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const renderWorkout = ({ item }: { item: WorkoutDetail }) => {
    const { workingSets, volumeKg, minutes } = summarize(item);
    return (
      <Card>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
            {item.splitDayName}
          </Text>
          <Text style={[styles.date, { color: colors.textMuted }]}>{formatShortDate(item.startedAt)}</Text>
        </View>
        <View style={styles.stats}>
          <Stat label="Duración" value={`${minutes} min`} />
          <Stat label="Series" value={String(workingSets)} />
          <Stat label="Volumen" value={formatKg(volumeKg)} />
        </View>
        <Text style={[styles.exercises, { color: colors.textMuted }]} numberOfLines={2}>
          {item.exercises.map((g) => g.exercise.name).join(' · ')}
        </Text>
      </Card>
    );
  };

  return (
    <FlatList
      data={workouts}
      keyExtractor={(w) => w.id}
      renderItem={renderWorkout}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refresh} />}
      onEndReached={() => void loadMore()}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={
        error && workouts.length > 0 ? (
          <Text style={[styles.exercises, { color: colors.danger }]}>{error}</Text>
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
  header: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
  title: { flex: 1, fontSize: fontSize.lg, fontWeight: '700' },
  date: { fontSize: fontSize.sm, textTransform: 'capitalize' },
  stats: { flexDirection: 'row', gap: spacing.lg },
  stat: { gap: 2 },
  statValue: { fontSize: fontSize.md, fontWeight: '700', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: fontSize.xs },
  exercises: { fontSize: fontSize.sm },
});
