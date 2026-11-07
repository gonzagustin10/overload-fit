import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { StateView } from '../components/ui/StateView';
import { ExerciseCard } from '../components/workout/ExerciseCard';
import { ExerciseOptionsSheet } from '../components/workout/ExerciseOptionsSheet';
import { PersonalRecordBanner } from '../components/workout/PersonalRecordBanner';
import { RestTimerBanner } from '../components/workout/RestTimerBanner';
import { WorkoutSummaryModal, type RankChangeView } from '../components/workout/WorkoutSummaryModal';
import { useWorkoutCues } from '../hooks/useWorkoutCues';
import { rankChangesForSummary } from '../services/rankSummary';
import { useRecordsStore } from '../store/useRecordsStore';
import { useWorkoutStore, type ActiveExercise, type SetUpdate } from '../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../theme/theme';
import type { UUID } from '../types/types';
import { getFriendlyErrorMessage } from '../utils/errorMapper';
import { formatClock } from '../utils/format';
import { countIncompleteSets, summarizeWorkout, type WorkoutSummary } from '../utils/workoutSummary';
import { Text } from '../components/ui/Text';

type Dialog = 'finish' | 'discard' | null;

export default function WorkoutScreen() {
  const { colors } = useTheme();
  const activeWorkout = useWorkoutStore((s) => s.activeWorkout);
  const elapsedSeconds = useWorkoutStore((s) => s.elapsedSeconds);
  const suggestions = useWorkoutStore((s) => s.suggestions);
  const isSaving = useWorkoutStore((s) => s.isSaving);
  const storeError = useWorkoutStore((s) => s.error);
  const isResting = useWorkoutStore((s) => s.restTimer.status !== 'idle');

  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [summary, setSummary] = useState<{ dayName: string; data: WorkoutSummary; rankChanges: RankChangeView[] } | null>(null);
  const [optionsFor, setOptionsFor] = useState<UUID | null>(null);

  // Historial para detectar récords; al reemplazar un ejercicio se carga el del nuevo.
  const exerciseIds = activeWorkout?.exercises.map((e) => e.exercise.id).join(',') ?? '';
  useEffect(() => {
    if (exerciseIds) void useRecordsStore.getState().loadForActiveWorkout();
  }, [exerciseIds]);

  // Pantalla encendida, vibración y voz al terminar el descanso (según Ajustes).
  useWorkoutCues(activeWorkout !== null);

  // Callbacks estables: las tarjetas y filas memoizadas no se re-renderizan por ellos.
  const handleUpdateSet = useCallback((setId: UUID, fields: SetUpdate) => {
    try {
      void useWorkoutStore.getState().updateSet(setId, fields);
    } catch (error) {
      setActionError(getFriendlyErrorMessage(error));
    }
  }, []);

  const handleToggleSet = useCallback((setId: UUID, completed: boolean) => {
    const store = useWorkoutStore.getState();
    try {
      if (completed) {
        void store.completeSet(setId).then(() => useRecordsStore.getState().checkCompletedSet(setId));
      } else {
        void store.updateSet(setId, { isCompleted: false });
      }
    } catch (error) {
      setActionError(getFriendlyErrorMessage(error));
    }
  }, []);

  const handleRemoveSet = useCallback((setId: UUID) => {
    try {
      void useWorkoutStore.getState().removeSet(setId);
    } catch (error) {
      setActionError(getFriendlyErrorMessage(error));
    }
  }, []);

  const handleAddSet = useCallback((exerciseId: UUID) => {
    try {
      void useWorkoutStore.getState().addSet(exerciseId);
    } catch (error) {
      setActionError(getFriendlyErrorMessage(error));
    }
  }, []);

  const handleOpenOptions = useCallback((exerciseId: UUID) => setOptionsFor(exerciseId), []);

  const moveExercise = (exerciseId: UUID, toIndex: number) => {
    try {
      useWorkoutStore.getState().moveExercise(exerciseId, toIndex);
    } catch (error) {
      setActionError(getFriendlyErrorMessage(error));
    }
  };

  const finish = async () => {
    const dayName = activeWorkout?.splitDayName ?? '';
    setBusy(true);
    setActionError(null);
    try {
      // El historial anterior se toma antes de terminar: después el store de récords se vacía.
      const history = useRecordsStore.getState().historySets;
      const exercises = new Map((activeWorkout?.exercises ?? []).map((e) => [e.exercise.id, e.exercise] as const));
      const saved = await useWorkoutStore.getState().finishWorkout();
      useRecordsStore.getState().reset();
      setDialog(null);
      setSummary({
        dayName,
        data: summarizeWorkout(saved),
        rankChanges: rankChangesForSummary(history, saved, exercises),
      });
    } catch (error) {
      setDialog(null);
      setActionError(getFriendlyErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  const discard = async () => {
    // Se cierra el diálogo y se pasa a la vista de salida ANTES de vaciar el store: así ningún
    // Modal ni subcomponente queda montado leyendo una sesión que ya es null.
    setDialog(null);
    setLeaving(true);
    try {
      await useWorkoutStore.getState().discardWorkout();
      useRecordsStore.getState().reset();
      router.replace('/');
    } catch (error) {
      setLeaving(false);
      setActionError(getFriendlyErrorMessage(error));
    }
  };

  const incompleteSets = activeWorkout ? countIncompleteSets(activeWorkout.exercises) : 0;
  const totalSets = activeWorkout?.exercises.reduce((n, e) => n + e.sets.length, 0) ?? 0;
  const doneSets = activeWorkout?.exercises.reduce((n, e) => n + e.sets.filter((x) => x.isCompleted).length, 0) ?? 0;

  const requestFinish = () => {
    if (incompleteSets > 0) setDialog('finish');
    else void finish();
  };

  const renderExercise = useCallback(
    ({ item }: { item: ActiveExercise }) => (
      <ExerciseCard
        exercise={item}
        suggestion={suggestions[item.exercise.id]}
        onUpdateSet={handleUpdateSet}
        onToggleSet={handleToggleSet}
        onRemoveSet={handleRemoveSet}
        onAddSet={handleAddSet}
        onOpenOptions={handleOpenOptions}
      />
    ),
    [suggestions, handleUpdateSet, handleToggleSet, handleRemoveSet, handleAddSet, handleOpenOptions],
  );

  const summaryModal = (
    <WorkoutSummaryModal
      visible={summary !== null}
      dayName={summary?.dayName ?? ''}
      summary={summary?.data ?? null}
      rankChanges={summary?.rankChanges}
      onClose={() => {
        setSummary(null);
        router.replace('/');
      }}
    />
  );

  // Sin sesión (o saliendo de ella) no se renderiza nada que lea `activeWorkout`.
  if (!activeWorkout || leaving) {
    return (
      <>
        <Stack.Screen options={{ title: 'Entrenamiento' }} />
        {summary || leaving ? (
          <View style={styles.flex} />
        ) : (
          <StateView
            icon="barbell-outline"
            title="No hay una sesión en curso"
            actionLabel="Volver al inicio"
            onAction={() => router.replace('/')}
          />
        )}
        {summaryModal}
      </>
    );
  }

  const error = actionError ?? storeError;
  const optionsIndex = activeWorkout.exercises.findIndex((ex) => ex.exercise.id === optionsFor);
  const optionsExercise = activeWorkout.exercises[optionsIndex] ?? null;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: activeWorkout.splitDayName,
          headerRight: () => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Opciones del entrenamiento"
              onPress={() => setDialog('discard')}
              hitSlop={10}
            >
              <Ionicons name="ellipsis-horizontal-circle-outline" size={26} color={colors.text} />
            </Pressable>
          ),
        }}
      />

      <FlatList
        data={activeWorkout.exercises}
        keyExtractor={(ex) => ex.exercise.id}
        renderItem={renderExercise}
        contentContainerStyle={[styles.list, isResting && styles.listWithTimer]}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.headerWrap}>
            <View style={styles.header}>
              <View style={styles.flex}>
                <Text style={[styles.eyebrow, { color: colors.textMuted }]} numberOfLines={1}>
                  {activeWorkout.splitDayName}
                </Text>
                <Text
                  mono
                  style={[styles.clock, { color: colors.text }]}
                  accessibilityLabel="Tiempo de entrenamiento"
                >
                  {formatClock(elapsedSeconds)}
                </Text>
              </View>
              <View style={[styles.savePill, { backgroundColor: colors.surfaceMuted }]}>
                <Ionicons
                  name={isSaving ? 'sync-outline' : 'checkmark-circle'}
                  size={14}
                  color={isSaving ? colors.textMuted : colors.success}
                />
                <Text style={[styles.savePillText, { color: colors.textMuted }]}>
                  {isSaving ? 'Guardando…' : 'Cambios guardados'}
                </Text>
              </View>
            </View>
            {totalSets > 0 && (
              <View style={styles.progressRow}>
                <View style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}>
                  <View
                    style={[
                      styles.progressFill,
                      { backgroundColor: colors.primary, width: `${Math.round((doneSets / totalSets) * 100)}%` },
                    ]}
                  />
                </View>
                <Text mono style={[styles.progressText, { color: colors.textMuted }]}>
                  {doneSets}/{totalSets} series
                </Text>
              </View>
            )}
          </View>
        }
        ListFooterComponent={
          <View style={styles.footer}>
            {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}
            <Button title="Finalizar entrenamiento" icon="checkmark-circle" size="lg" fullWidth onPress={requestFinish} />
          </View>
        }
      />

      <RestTimerBanner />
      <PersonalRecordBanner />

      <ExerciseOptionsSheet
        key={optionsFor ?? 'closed'}
        exercise={optionsExercise}
        canMoveUp={optionsIndex > 0}
        canMoveDown={optionsIndex >= 0 && optionsIndex < activeWorkout.exercises.length - 1}
        onMoveUp={() => optionsFor && moveExercise(optionsFor, optionsIndex - 1)}
        onMoveDown={() => optionsFor && moveExercise(optionsFor, optionsIndex + 1)}
        loadReplacements={() => useWorkoutStore.getState().getReplacementOptions(optionsFor ?? '')}
        onReplace={(replacement) => useWorkoutStore.getState().replaceExercise(optionsFor ?? '', replacement)}
        onClose={() => setOptionsFor(null)}
      />

      <ConfirmDialog
        visible={dialog === 'finish'}
        title="¿Finalizar entrenamiento?"
        message={`Tenés ${incompleteSets} ${incompleteSets === 1 ? 'serie' : 'series'} sin marcar. Se guardan como no completadas y no cuentan para tu progresión.`}
        confirmLabel="Finalizar"
        loading={busy}
        onConfirm={() => void finish()}
        onCancel={() => setDialog(null)}
      />
      <ConfirmDialog
        visible={dialog === 'discard'}
        title="¿Descartar entrenamiento?"
        message="Se pierde todo lo registrado en esta sesión. Esta acción no se puede deshacer."
        confirmLabel="Descartar"
        confirmVariant="danger"
        loading={busy}
        onConfirm={() => void discard()}
        onCancel={() => setDialog(null)}
      />
      {summaryModal}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.md },
  // Deja lugar para que el banner del descanso no tape la última tarjeta.
  listWithTimer: { paddingBottom: 220 },
  headerWrap: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  eyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  clock: { fontSize: 34, lineHeight: 40, fontWeight: '700' },
  savePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  savePillText: { fontSize: 11, fontWeight: '600' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  progressTrack: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2 },
  progressText: { fontSize: fontSize.xs, fontWeight: '600' },
  caption: { fontSize: fontSize.sm },
  footer: { gap: spacing.sm, marginTop: spacing.sm },
});
