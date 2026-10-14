import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Chip } from '../../components/ui/Chip';
import { StateView } from '../../components/ui/StateView';
import { useHistoryStore } from '../../store/useHistoryStore';
import { useRoutineStore } from '../../store/useRoutineStore';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import { fontSize, spacing, useTheme } from '../../theme/theme';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import { formatDuration } from '../../utils/format';
import { getNextSplitDay } from '../../utils/nextSplitDay';

export default function TrainScreen() {
  const { colors } = useTheme();

  const activeSplit = useRoutineStore((s) => s.activeSplit);
  const routinesLoading = useRoutineStore((s) => s.isLoading);
  const hasRoutines = useRoutineStore((s) => s.allSplits.length > 0);
  const loadActiveSplit = useRoutineStore((s) => s.loadActiveSplit);

  const lastTrainedDayId = useHistoryStore((s) => s.workouts[0]?.splitDayId ?? null);
  const refreshHistory = useHistoryStore((s) => s.refresh);

  const activeWorkout = useWorkoutStore((s) => s.activeWorkout);
  const elapsedSeconds = useWorkoutStore((s) => s.elapsedSeconds);
  const isStarting = useWorkoutStore((s) => s.isLoading);
  const startWorkout = useWorkoutStore((s) => s.startWorkoutFromRoutineDay);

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
      await startWorkout(selectedDay.id);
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
            <Ionicons name="pulse" size={22} color={colors.primary} />
            <View style={styles.flex}>
              <Text style={[styles.overline, { color: colors.primary }]}>Sesión en curso</Text>
              <Text style={[styles.title, { color: colors.text }]}>{activeWorkout.splitDayName}</Text>
            </View>
            <Text style={[styles.timer, { color: colors.text }]}>{formatDuration(elapsedSeconds)}</Text>
          </View>
          <Button title="Continuar entrenamiento" icon="play" onPress={() => router.push('/workout')} />
        </Card>
      )}

      {activeSplit ? (
        <Card>
          <Text style={[styles.overline, { color: colors.textMuted }]}>{activeSplit.name}</Text>
          <Text style={[styles.title, { color: colors.text }]}>
            {selectedDay ? selectedDay.name : 'Sin días'}
          </Text>
          {selectedDay?.id === suggestedDay?.id && selectedDay && (
            <Text style={[styles.caption, { color: colors.textMuted }]}>Te toca hoy según tu último entrenamiento</Text>
          )}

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
            <View style={styles.exerciseList}>
              {selectedDay.exercises.map((re) => (
                <View key={re.id} style={styles.row}>
                  <Text style={[styles.exerciseName, { color: colors.text }]} numberOfLines={1}>
                    {re.exercise.name}
                  </Text>
                  <Text style={[styles.caption, { color: colors.textMuted }]}>
                    {re.targetSets} × {re.repRangeMin}-{re.repRangeMax}
                  </Text>
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              Este día no tiene ejercicios. Agregalos desde Rutinas.
            </Text>
          )}

          {startError && <Text style={[styles.caption, { color: colors.danger }]}>{startError}</Text>}

          <Button
            title="Iniciar entrenamiento"
            icon="barbell"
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.lg, flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  overline: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  title: { fontSize: fontSize.xl, fontWeight: '700' },
  timer: { fontSize: fontSize.lg, fontWeight: '600', fontVariant: ['tabular-nums'] },
  caption: { fontSize: fontSize.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginVertical: spacing.xs },
  exerciseList: { gap: spacing.xs, marginBottom: spacing.sm },
  exerciseName: { flex: 1, fontSize: fontSize.md },
});
