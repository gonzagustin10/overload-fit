import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { StateView } from '../components/ui/StateView';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { fontSize, spacing, useTheme } from '../theme/theme';
import { formatDuration } from '../utils/format';

/**
 * Esqueleto de la sesión activa: resumen, cronómetro y acciones.
 * El registro de series (checkboxes, peso/reps, descanso) se arma en la próxima iteración.
 */
export default function WorkoutScreen() {
  const { colors } = useTheme();
  const activeWorkout = useWorkoutStore((s) => s.activeWorkout);
  const elapsedSeconds = useWorkoutStore((s) => s.elapsedSeconds);
  const suggestions = useWorkoutStore((s) => s.suggestions);
  const error = useWorkoutStore((s) => s.error);
  const finishWorkout = useWorkoutStore((s) => s.finishWorkout);
  const discardWorkout = useWorkoutStore((s) => s.discardWorkout);

  const [busy, setBusy] = useState<'finish' | 'discard' | null>(null);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  if (!activeWorkout) {
    return (
      <StateView
        icon="barbell-outline"
        title="No hay una sesión en curso"
        actionLabel="Volver al inicio"
        onAction={() => router.replace('/')}
      />
    );
  }

  const run = async (action: 'finish' | 'discard') => {
    setBusy(action);
    try {
      await (action === 'finish' ? finishWorkout() : discardWorkout());
      router.replace(action === 'finish' ? '/history' : '/');
    } catch {
      // El error queda en el store y se muestra en pantalla.
    } finally {
      setBusy(null);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>{activeWorkout.splitDayName}</Text>
        <Text style={[styles.timer, { color: colors.primary }]}>{formatDuration(elapsedSeconds)}</Text>
      </View>

      {activeWorkout.exercises.map((ex) => {
        const done = ex.sets.filter((s) => s.isCompleted).length;
        return (
          <Card key={ex.exercise.id}>
            <Text style={[styles.exercise, { color: colors.text }]}>{ex.exercise.name}</Text>
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              {done}/{ex.sets.length} series · {ex.repRangeMin}-{ex.repRangeMax} reps · {ex.restSeconds}s descanso
            </Text>
            {suggestions[ex.exercise.id] && (
              <Text style={[styles.caption, { color: colors.primary }]}>{suggestions[ex.exercise.id]?.message}</Text>
            )}
          </Card>
        );
      })}

      {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}

      <Button
        title="Finalizar entrenamiento"
        icon="checkmark-circle"
        size="lg"
        fullWidth
        loading={busy === 'finish'}
        disabled={busy !== null}
        onPress={() => run('finish')}
      />
      {confirmDiscard ? (
        <View style={styles.confirm}>
          <Text style={[styles.caption, { color: colors.text }]}>¿Descartar la sesión? Se pierde lo registrado.</Text>
          <View style={styles.confirmActions}>
            <Button title="Cancelar" variant="secondary" onPress={() => setConfirmDiscard(false)} />
            <Button
              title="Descartar"
              variant="danger"
              loading={busy === 'discard'}
              disabled={busy !== null}
              onPress={() => run('discard')}
            />
          </View>
        </View>
      ) : (
        <Button title="Descartar sesión" variant="secondary" disabled={busy !== null} onPress={() => setConfirmDiscard(true)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { fontSize: fontSize.xxl, fontWeight: '700' },
  timer: { fontSize: fontSize.xl, fontWeight: '700', fontVariant: ['tabular-nums'] },
  exercise: { fontSize: fontSize.md, fontWeight: '600' },
  caption: { fontSize: fontSize.sm },
  confirm: { gap: spacing.sm },
  confirmActions: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'flex-end' },
});
