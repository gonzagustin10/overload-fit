import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { StreakPill } from '../../components/history/StreakPill';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { StateView } from '../../components/ui/StateView';
import { SessionPreview } from '../../components/workout/SessionPreview';
import { useHistoryStore } from '../../store/useHistoryStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useRoutineStore } from '../../store/useRoutineStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import { formatDuration } from '../../utils/format';
import { toLocalDate } from '../../utils/dates';
import { getNextSplitDay } from '../../utils/nextSplitDay';
import { Text } from '../../components/ui/Text';
import { HomeHeader } from '../../components/home/HomeHeader';
import { QuickAccess } from '../../components/home/QuickAccess';
import { RecentPrs } from '../../components/home/RecentPrs';
import { WeeklySummary } from '../../components/home/WeeklySummary';
import { computeRecentPrs } from '../../utils/recentPrs';
import { computeWeeklyStats } from '../../utils/weeklyStats';

export default function TrainScreen() {
  const { colors } = useTheme();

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
  const lastTrainedDayId = useHistoryStore((s) => s.workouts[0]?.splitDayId ?? null);
  const refreshHistory = useHistoryStore((s) => s.refresh);

  const activeWorkout = useWorkoutStore((s) => s.activeWorkout);
  const elapsedSeconds = useWorkoutStore((s) => s.elapsedSeconds);
  const isStarting = useWorkoutStore((s) => s.isLoading);
  const startWorkout = useWorkoutStore((s) => s.startWorkoutFromRoutineDay);

  const warmup = useSettingsStore((s) => s.warmupEnabled);
  const setWarmup = useSettingsStore((s) => s.setWarmupEnabled);
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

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
  const selectedDay =
    activeSplit?.days.find((d) => d.id === selectedDayId) ?? suggestedDay;

  const handleStart = async () => {
    if (!selectedDay) return;
    setStartError(null);
    try {
      await startWorkout(selectedDay.id, { warmup });
      router.push('/workout');
    } catch (error) {
      setStartError(getFriendlyErrorMessage(error));
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <HomeHeader displayName={displayName} />

      {activeWorkout && (
        <Card highlighted onPress={() => router.push('/workout')} accessibilityLabel="Continuar sesión en curso">
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted }]}>
              <Ionicons name="pulse" size={22} color={colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={[styles.overline, { color: colors.primary }]}>Sesión en curso</Text>
              <Text style={[styles.title, { color: colors.text }]}>{activeWorkout.splitDayName}</Text>
            </View>
            <Text mono style={[styles.timer, { color: colors.text }]}>{formatDuration(elapsedSeconds)}</Text>
          </View>
          <Button title="Continuar entrenamiento" icon="play" onPress={() => router.push('/workout')} />
        </Card>
      )}

      <StreakPill />

      {activeSplit ? (
        <Card>
          <Text style={[styles.overline, { color: colors.primary }]}>
            {selectedDay && selectedDay.id === suggestedDay?.id ? 'Entrenamiento de hoy' : 'Entrenamiento'}
          </Text>
          <Text style={[styles.title, { color: colors.text }]}>
            {selectedDay ? selectedDay.name : 'Sin días'}
          </Text>
          {selectedDay?.id === suggestedDay?.id && selectedDay && (
            <Text style={[styles.caption, { color: colors.textMuted }]}>Te toca hoy según tu último entrenamiento</Text>
          )}
          <Text style={[styles.caption, { color: colors.textMuted }]}>{activeSplit.name}</Text>

          <View style={styles.chips}>
            {activeSplit.days.map((day) => (
              <Chip
                key={day.id}
                label={day.name}
                selected={day.id === selectedDay?.id}
                onPress={() => setSelectedDayId(day.id)}
              />
            ))}
          </View>

          {selectedDay && selectedDay.exercises.length > 0 ? (
            <SessionPreview exercises={selectedDay.exercises} warmup={warmup} onWarmupChange={setWarmup} />
          ) : (
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              Este día no tiene ejercicios. Agregalos desde Rutinas.
            </Text>
          )}

          {startError && <Text style={[styles.caption, { color: colors.danger }]}>{startError}</Text>}

          <Button
            title="Iniciar entrenamiento"
            icon="play"
            size="lg"
            fullWidth
            loading={isStarting}
            disabled={!selectedDay || selectedDay.exercises.length === 0 || activeWorkout !== null}
            onPress={handleStart}
          />
          {activeWorkout && (
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              Terminá la sesión en curso para iniciar otra.
            </Text>
          )}
        </Card>
      ) : (
        !routinesLoading && (
          <StateView
            icon="calendar-outline"
            title="Todavía no tenés una rutina activa"
            message={
              hasRoutines
                ? 'Elegí cuál de tus rutinas querés usar para empezar a entrenar.'
                : 'Armá tu split y asigná ejercicios a cada día para empezar a entrenar.'
            }
            actionLabel={hasRoutines ? 'Elegir rutina' : 'Crear rutina'}
            onAction={() => router.push(hasRoutines ? '/routines' : '/routines/new')}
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
  content: { padding: spacing.lg, gap: spacing.lg, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  overline: { fontSize: fontSize.xs, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.6 },
  title: { fontSize: fontSize.xl, fontWeight: '700' },
  timer: { fontSize: fontSize.lg, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  iconBox: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.xs },
});
