import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { HomeHeader } from '../../components/home/HomeHeader';
import { QuickAccess } from '../../components/home/QuickAccess';
import { RecentPrs } from '../../components/home/RecentPrs';
import { TodayWorkout } from '../../components/home/TodayWorkout';
import { WeeklySummary } from '../../components/home/WeeklySummary';
import { StreakPill } from '../../components/history/StreakPill';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { Text } from '../../components/ui/Text';
import { useStartTraining } from '../../hooks/useStartTraining';
import { useHistoryStore } from '../../store/useHistoryStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useRoutineStore } from '../../store/useRoutineStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { toLocalDate } from '../../utils/dates';
import { formatDuration } from '../../utils/format';
import { getNextSplitDay } from '../../utils/nextSplitDay';
import { computeRecentPrs } from '../../utils/recentPrs';
import { computeWeeklyStats } from '../../utils/weeklyStats';

/** Inicio: misma estructura que la pantalla "Inicio" de v0. */
export default function HomeScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const activeSplit = useRoutineStore((s) => s.activeSplit);
  const routinesLoading = useRoutineStore((s) => s.isLoading);
  const hasRoutines = useRoutineStore((s) => s.allSplits.length > 0);
  const loadActiveSplit = useRoutineStore((s) => s.loadActiveSplit);

  const weightUnit = useProfileStore((s) => s.profile.weightUnit);
  const workouts = useHistoryStore((s) => s.workouts);
  const weeks = useMemo(() => computeWeeklyStats(workouts), [workouts]);
  const recentPrs = useMemo(() => computeRecentPrs(workouts), [workouts]);
  const displayName = useSettingsStore((s) => s.displayName);
  const weeklyGoal = useSettingsStore((s) => s.weeklyGoal);
  const lastTrainedDayId = workouts[0]?.splitDayId ?? null;
  const refreshHistory = useHistoryStore((s) => s.refresh);

  const activeWorkout = useWorkoutStore((s) => s.activeWorkout);
  const elapsedSeconds = useWorkoutStore((s) => s.elapsedSeconds);
  const { start, isStarting, error } = useStartTraining();

  const warmup = useSettingsStore((s) => s.warmupEnabled);
  const setWarmup = useSettingsStore((s) => s.setWarmupEnabled);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void loadActiveSplit();
      // Tras la primera página, trae páginas hasta cubrir las últimas 6 semanas (y los PRs recientes).
      void (async () => {
        await refreshHistory();
        const windowStart = weeks[0]?.weekStart ?? '';
        for (let i = 0; i < 10; i++) {
          const { workouts: loaded, hasMore, loadMore } = useHistoryStore.getState();
          const oldest = loaded[loaded.length - 1];
          if (!hasMore || (oldest && toLocalDate(new Date(oldest.startedAt)) < windowStart)) break;
          await loadMore();
        }
      })();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loadActiveSplit, refreshHistory]),
  );

  // Meta semanal: la configurada; si es 0, los días de la rutina activa; si tampoco, sin meta.
  const sessionGoal = weeklyGoal > 0 ? weeklyGoal : activeSplit?.days.length || null;

  const suggestedDay = activeSplit ? getNextSplitDay(activeSplit.days, lastTrainedDayId) : null;
  const selectedDay = activeSplit?.days.find((d) => d.id === selectedDayId) ?? suggestedDay;
  const lastDoneAt = selectedDay ? (workouts.find((w) => w.splitDayId === selectedDay.id)?.startedAt ?? null) : null;

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
    >
      <HomeHeader displayName={displayName} />

      {activeWorkout && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continuar sesión en curso"
          onPress={() => router.push('/workout')}
          style={[styles.running, { backgroundColor: colors.surface, borderColor: colors.primary }]}
        >
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted }]}>
              <Ionicons name="pulse" size={22} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.overline, { color: colors.primary }]}>Sesión en curso</Text>
              <Text style={[styles.runningTitle, { color: colors.text }]}>{activeWorkout.splitDayName}</Text>
            </View>
            <Text mono style={[styles.timer, { color: colors.text }]}>
              {formatDuration(elapsedSeconds)}
            </Text>
          </View>
          <Button title="Continuar entrenamiento" icon="play" size="lg" fullWidth onPress={() => router.push('/workout')} />
        </Pressable>
      )}

      <StreakPill />

      {activeSplit && selectedDay ? (
        <TodayWorkout
          day={selectedDay}
          isSuggested={selectedDay.id === suggestedDay?.id}
          lastDoneAt={lastDoneAt}
          days={activeSplit.days}
          onSelectDay={setSelectedDayId}
          warmup={warmup}
          onWarmupChange={setWarmup}
          onStart={() => void start(selectedDay.id)}
          loading={isStarting}
          disabled={activeWorkout !== null}
          error={error}
        />
      ) : (
        !routinesLoading && (
          <EmptyState
            icon="calendar-outline"
            title="Todavía no tenés una rutina activa"
            description={
              hasRoutines
                ? 'Elegí cuál de tus rutinas querés usar para empezar a entrenar.'
                : 'Armá tu split y asigná ejercicios a cada día para empezar a entrenar.'
            }
            action={
              <Button
                title={hasRoutines ? 'Elegir rutina' : 'Crear rutina'}
                onPress={() => router.push(hasRoutines ? '/routines' : '/routines/new')}
              />
            }
          />
        )
      )}

      <WeeklySummary weeks={weeks} weightUnit={weightUnit} sessionGoal={sessionGoal} />

      <RecentPrs prs={recentPrs} weightUnit={weightUnit} />

      <QuickAccess />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingBottom: 24, gap: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  running: { borderRadius: radius.lg, borderWidth: 2, padding: spacing.lg, gap: spacing.md },
  overline: { fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  runningTitle: { fontSize: fontSize.xl, fontWeight: '700' },
  timer: { fontSize: fontSize.lg, fontWeight: '700' },
  iconBox: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
});
