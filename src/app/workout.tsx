import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { StateView } from '../components/ui/StateView';
import { ExerciseCard } from '../components/workout/ExerciseCard';
import { ExerciseDetails } from '../components/workout/ExerciseDetails';
import { ExerciseNavigator } from '../components/workout/ExerciseNavigator';
import { ExerciseOptionsSheet } from '../components/workout/ExerciseOptionsSheet';
import { GripSheet } from '../components/workout/GripSheet';
import { PersonalRecordBanner } from '../components/workout/PersonalRecordBanner';
import { RestTimerBanner } from '../components/workout/RestTimerBanner';
import { WorkoutSummaryModal, type RankChangeView } from '../components/workout/WorkoutSummaryModal';
import { useWorkoutCues } from '../hooks/useWorkoutCues';
import { rankChangesForSummary } from '../services/rankSummary';
import { getRepositories } from '../db/repositories';
import { requireUserId } from '../store/useAuthStore';
import { useRecordsStore } from '../store/useRecordsStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useWorkoutStore, type SetUpdate } from '../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../theme/theme';
import type { UUID } from '../types/types';
import { getFriendlyErrorMessage } from '../utils/errorMapper';
import { toLocalDate } from '../utils/dates';
import { formatDuration } from '../utils/format';
import { sessionPrs, type SessionPr } from '../utils/sessionPrs';
import { computeStreak, type StreakInfo } from '../utils/streak';
import { countIncompleteSets, summarizeWorkout, type WorkoutSummary } from '../utils/workoutSummary';
import { Text } from '../components/ui/Text';

type Dialog = 'finish' | 'discard' | null;

interface SummaryState {
  workoutId: string;
  dayName: string;
  data: WorkoutSummary;
  rankChanges: RankChangeView[];
  records: SessionPr[];
  streak: StreakInfo | null;
}

/** Racha con la sesión recién guardada incluida. Si falla la lectura devuelve null. */
async function streakAfterSession(): Promise<StreakInfo | null> {
  try {
    const { workouts } = await getRepositories();
    const starts = await workouts.getTrainingStarts(requireUserId());
    const today = toLocalDate(new Date());
    return computeStreak([...starts.map((iso) => toLocalDate(new Date(iso))), today], today);
  } catch {
    return null;
  }
}

/** Interruptor rápido del encabezado (pantalla encendida, voz, vibración): píldora On/Off de v0. */
function HeaderToggle({
  icon,
  iconOff,
  label,
  value,
  onToggle,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  iconOff: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: boolean;
  onToggle: () => void;
}) {
  const { colors } = useTheme();
  const tone = value ? colors.primary : colors.textMuted;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={onToggle}
      style={[styles.headerToggle, { backgroundColor: value ? `${colors.primary}26` : colors.surfaceMuted }]}
    >
      <Ionicons name={value ? icon : iconOff} size={14} color={tone} />
      <Text style={[styles.headerToggleText, { color: tone }]}>{value ? 'On' : 'Off'}</Text>
    </Pressable>
  );
}

export default function WorkoutScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const activeWorkout = useWorkoutStore((s) => s.activeWorkout);
  const elapsedSeconds = useWorkoutStore((s) => s.elapsedSeconds);
  const suggestions = useWorkoutStore((s) => s.suggestions);
  const isSaving = useWorkoutStore((s) => s.isSaving);
  const storeError = useWorkoutStore((s) => s.error);

  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [summary, setSummary] = useState<SummaryState | null>(null);
  const [optionsFor, setOptionsFor] = useState<UUID | null>(null);
  const [gripFor, setGripFor] = useState<UUID | null>(null);
  // Ejercicio visible: se sigue por id (mover o reordenar no cambia de ejercicio); al
  // reemplazarlo se pasa a su reemplazo.
  const [currentId, setCurrentId] = useState<UUID | null>(() => activeWorkout?.exercises[0]?.exercise.id ?? null);

  const keepScreenOn = useSettingsStore((s) => s.keepScreenOn);
  const voiceCues = useSettingsStore((s) => s.voiceCues);
  const restVibration = useSettingsStore((s) => s.restVibration);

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
      const streak = await streakAfterSession();
      setDialog(null);
      setSummary({
        workoutId: saved.id,
        dayName,
        data: summarizeWorkout(saved),
        rankChanges: rankChangesForSummary(history, saved, exercises),
        records: sessionPrs(history, saved, exercises),
        streak,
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

  const summaryModal = (
    <WorkoutSummaryModal
      visible={summary !== null}
      dayName={summary?.dayName ?? ''}
      summary={summary?.data ?? null}
      rankChanges={summary?.rankChanges}
      streak={summary?.streak}
      records={summary?.records}
      onViewHistory={() => {
        setSummary(null);
        router.replace('/history');
      }}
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
        <ScreenHeader title="Entrenamiento" back={() => router.replace('/')} />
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
  const foundIndex = activeWorkout.exercises.findIndex((ex) => ex.exercise.id === currentId);
  const currentIndex = Math.max(0, foundIndex);
  const currentExercise = activeWorkout.exercises[currentIndex];
  const selectExercise = (index: number) => {
    const target = activeWorkout.exercises[index];
    if (target) setCurrentId(target.exercise.id);
  };
  const optionsIndex = activeWorkout.exercises.findIndex((ex) => ex.exercise.id === optionsFor);
  const optionsExercise = activeWorkout.exercises[optionsIndex] ?? null;
  const gripExercise = activeWorkout.exercises.find((ex) => ex.exercise.id === gripFor) ?? null;

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Cabecera de session-screen.tsx: día + cronómetro + Finalizar, interruptores y progreso. */}
      <View style={[styles.header, { paddingTop: insets.top + 4, borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <View style={styles.headerTop}>
          <View style={styles.flex}>
            <View style={styles.eyebrowRow}>
              <Text style={[styles.eyebrow, { color: colors.textMuted }]} numberOfLines={1}>
                {activeWorkout.splitDayName}
              </Text>
              <Ionicons
                name={isSaving ? 'sync-outline' : 'checkmark-circle'}
                size={12}
                color={isSaving ? colors.textMuted : colors.success}
                accessibilityLabel={isSaving ? 'Guardando cambios' : 'Cambios guardados'}
              />
            </View>
            <Text mono style={[styles.clock, { color: colors.text }]} accessibilityLabel="Tiempo de entrenamiento">
              {formatDuration(elapsedSeconds)}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Finalizar y guardar el entrenamiento"
            onPress={requestFinish}
            style={({ pressed }) => [styles.finishButton, { backgroundColor: colors.success }, pressed && styles.pressed]}
          >
            <Text style={[styles.finishText, { color: colors.background }]}>Finalizar</Text>
          </Pressable>
        </View>
        <View style={styles.togglesRow}>
          <HeaderToggle
            icon="bulb"
            iconOff="bulb-outline"
            label="Mantener pantalla encendida"
            value={keepScreenOn}
            onToggle={() => useSettingsStore.getState().updateSettings({ keepScreenOn: !keepScreenOn })}
          />
          <HeaderToggle
            icon="volume-high"
            iconOff="volume-mute"
            label="Avisos por voz"
            value={voiceCues}
            onToggle={() => useSettingsStore.getState().updateSettings({ voiceCues: !voiceCues })}
          />
          <HeaderToggle
            icon="phone-portrait"
            iconOff="phone-portrait-outline"
            label="Vibración al terminar el descanso"
            value={restVibration}
            onToggle={() => useSettingsStore.getState().updateSettings({ restVibration: !restVibration })}
          />
          <Text mono style={[styles.seriesCount, { color: colors.textMuted }]}>
            {doneSets}/{totalSets} series
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}>
          <View
            style={[
              styles.progressFill,
              { backgroundColor: colors.primary, width: `${totalSets > 0 ? Math.round((doneSets / totalSets) * 100) : 0}%` },
            ]}
          />
        </View>
      </View>

      <FlatList
        data={currentExercise ? [currentExercise] : []}
        keyExtractor={(ex) => ex.exercise.id}
        renderItem={({ item }) => (
          <ExerciseCard
            exercise={item}
            position={currentIndex + 1}
            total={activeWorkout.exercises.length}
            onUpdateSet={handleUpdateSet}
            onToggleSet={handleToggleSet}
            onRemoveSet={handleRemoveSet}
            onAddSet={handleAddSet}
            onOpenOptions={handleOpenOptions}
            onOpenGrip={setGripFor}
          />
        )}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListFooterComponent={
          <View style={styles.footer}>
            <ExerciseNavigator exercises={activeWorkout.exercises} index={currentIndex} onSelect={selectExercise} />
            {currentExercise && <ExerciseDetails exercise={currentExercise} suggestion={suggestions[currentExercise.exercise.id]} />}
            {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}
            {/* Descartar: función propia de la app (v0 no la muestra), al final de la página. */}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Opciones del entrenamiento"
              onPress={() => setDialog('discard')}
              style={styles.discard}
            >
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={[styles.discardText, { color: colors.danger }]}>Descartar entrenamiento</Text>
            </Pressable>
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
        onReplace={(replacement) => {
          if (optionsFor === currentId) setCurrentId(replacement.id);
          return useWorkoutStore.getState().replaceExercise(optionsFor ?? '', replacement);
        }}
        onClose={() => setOptionsFor(null)}
      />

      <GripSheet
        exercise={gripExercise}
        onChange={(selection) => {
          if (!gripFor) return;
          useWorkoutStore
            .getState()
            .setExerciseGrip(gripFor, selection)
            .catch((error: unknown) => setActionError(getFriendlyErrorMessage(error)));
        }}
        onClose={() => setGripFor(null)}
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
  pressed: { opacity: 0.85, transform: [{ scale: 0.95 }] },
  // Cabecera de v0: px-4 pt-1 pb-3 border-b.
  header: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, borderBottomWidth: 1, zIndex: 20 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  eyebrow: { flexShrink: 1, fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  clock: { fontSize: 30, lineHeight: 36, fontWeight: '900' },
  finishButton: { height: 44, borderRadius: radius.md, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center' },
  finishText: { fontSize: fontSize.sm, fontWeight: '700' },
  togglesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  headerToggle: { height: 36, borderRadius: radius.pill, paddingHorizontal: spacing.md, flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerToggleText: { fontSize: 11, fontWeight: '600' },
  seriesCount: { marginLeft: 'auto', fontSize: 12, fontWeight: '600' },
  progressTrack: { marginTop: spacing.sm, height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: 4, borderRadius: 2 },
  // Contenido: px-4 pt-4 pb-28.
  list: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: 112 },
  caption: { fontSize: fontSize.sm },
  footer: { marginTop: spacing.lg, gap: spacing.md },
  discard: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  discardText: { fontSize: fontSize.sm, fontWeight: '600' },
});
