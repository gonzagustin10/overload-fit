import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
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
import { addDays, toLocalDate } from '../../utils/dates';
import { formatDuration, formatKg, minutesBetween } from '../../utils/format';
import { getNextSplitDay } from '../../utils/nextSplitDay';
import { Text } from '../../components/ui/Text';
import type { WorkoutDetail } from '../../types/types';

interface WeekStats {
  sessions: number;
  volumeKg: number;
  minutes: number;
}

/** Resumen de la semana en curso (lunes a hoy) a partir de lo ya cargado en el historial. */
function computeWeekStats(workouts: readonly WorkoutDetail[]): WeekStats {
  const today = toLocalDate();
  const monday = addDays(today, -((new Date().getDay() + 6) % 7));
  let sessions = 0;
  let volumeKg = 0;
  let minutes = 0;
  for (const w of workouts) {
    if (!w.finishedAt || toLocalDate(new Date(w.startedAt)) < monday) continue;
    sessions += 1;
    minutes += minutesBetween(w.startedAt, w.finishedAt);
    for (const group of w.exercises) {
      for (const set of group.sets) {
        if (set.isCompleted && !set.isWarmup) volumeKg += set.weightKg * set.reps;
      }
    }
  }
  return { sessions, volumeKg, minutes };
}

function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')} h` : `${m} min`;
}

function StatTile({ icon, label, value }: { icon: React.ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}>
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text mono style={[styles.tileValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.tileLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

export default function TrainScreen() {
  const { colors } = useTheme();

  const activeSplit = useRoutineStore((s) => s.activeSplit);
  const routinesLoading = useRoutineStore((s) => s.isLoading);
  const hasRoutines = useRoutineStore((s) => s.allSplits.length > 0);
  const loadActiveSplit = useRoutineStore((s) => s.loadActiveSplit);

  const weightUnit = useProfileStore((s) => s.profile.weightUnit);
  const workouts = useHistoryStore((s) => s.workouts);
  const weekStats = computeWeekStats(workouts);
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
      void refreshHistory();
    }, [loadActiveSplit, refreshHistory]),
  );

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

      {weekStats.sessions > 0 && (
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>Resumen semanal</Text>
            <Text style={[styles.caption, { color: colors.textMuted }]}>Esta semana</Text>
          </View>
          <Card>
            <View style={styles.tiles}>
              <StatTile icon="barbell-outline" label="Volumen" value={formatKg(weekStats.volumeKg, weightUnit)} />
              <StatTile icon="albums-outline" label="Sesiones" value={String(weekStats.sessions)} />
              <StatTile icon="time-outline" label="Tiempo" value={formatMinutes(weekStats.minutes)} />
            </View>
          </Card>
        </View>
      )}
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
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '700' },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: { flex: 1, gap: 2, borderRadius: radius.md, padding: spacing.md },
  tileValue: { fontSize: fontSize.md, fontWeight: '700' },
  tileLabel: { fontSize: 11 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.xs },
});
