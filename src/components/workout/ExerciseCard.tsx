import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useExerciseNotesStore } from '../../store/useExerciseNotesStore';
import { useRecordsStore } from '../../store/useRecordsStore';
import { useProfileStore } from '../../store/useProfileStore';
import type { ActiveExercise, SetUpdate } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { ProgressionSuggestion, UUID } from '../../types/types';
import { formatPreviousSet, lastSessionSets } from '../../utils/previousSets';
import { supersetLabel } from '../../utils/supersets';
import { formatSuggestion } from '../../utils/workoutSummary';
import { InjuryCaution } from '../exercises/InjuryCaution';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { SET_ROW_COLUMNS, SetRow } from './SetRow';
import { Text } from '../ui/Text';

interface ExerciseCardProps {
  exercise: ActiveExercise;
  suggestion: ProgressionSuggestion | undefined;
  onUpdateSet: (setId: UUID, fields: SetUpdate) => void;
  onToggleSet: (setId: UUID, completed: boolean) => void;
  onRemoveSet: (setId: UUID) => void;
  onAddSet: (exerciseId: UUID) => void;
  /** Abre el menú del ejercicio (mover / reemplazar). */
  onOpenOptions: (exerciseId: UUID) => void;
}

function ExerciseCardComponent({
  exercise,
  suggestion,
  onUpdateSet,
  onToggleSet,
  onRemoveSet,
  onAddSet,
  onOpenOptions,
}: ExerciseCardProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const showRpe = useProfileStore((s) => s.profile.rpeEnabled);
  const note = useExerciseNotesStore((s) => s.notes[exercise.exercise.id]);
  const history = useRecordsStore((s) => s.historySets[exercise.exercise.id]);
  const previousSets = useMemo(() => lastSessionSets(history), [history]);
  const name = exercise.exercise.name;
  const done = exercise.sets.filter((s) => s.isCompleted).length;
  const allDone = done === exercise.sets.length && done > 0;
  // Las de calentamiento muestran "C": la numeración cuenta solo las demás.
  let workingNumber = 0;
  const displayNumbers = exercise.sets.map((s) => (s.setType === 'warmup' ? 0 : ++workingNumber));

  return (
    <Card>
      {exercise.supersetGroup !== null && (
        <View style={styles.superset}>
          <Ionicons name="link" size={14} color={colors.primary} />
          <Text style={[styles.supersetText, { color: colors.primary }]}>Superserie {supersetLabel(exercise.supersetGroup)}</Text>
        </View>
      )}
      <View style={styles.header}>
        <Pressable
          style={styles.flex}
          accessibilityRole="link"
          accessibilityHint="Abre la ficha del ejercicio: récords, guía e historial."
          onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.exercise.id } })}
        >
          <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
        </Pressable>
        <View style={[styles.progressPill, { backgroundColor: allDone ? colors.successMuted : colors.surfaceMuted }]}>
          <Text mono style={[styles.progress, { color: allDone ? colors.success : colors.textMuted }]}>
            {done}/{exercise.sets.length}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Opciones de ${name}`}
          accessibilityHint="Mover o reemplazar el ejercicio en esta sesión."
          hitSlop={10}
          style={styles.options}
          onPress={() => onOpenOptions(exercise.exercise.id)}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
        </Pressable>
      </View>
      <Text mono style={[styles.meta, { color: colors.textMuted }]}>
        Objetivo {exercise.targetSets} × {exercise.repRangeMin}-{exercise.repRangeMax} reps · Descanso {exercise.restSeconds}s
      </Text>
      <InjuryCaution exerciseId={exercise.exercise.id} />
      {note && (
        <View style={[styles.userNote, { backgroundColor: colors.surfaceMuted }]} accessibilityLabel={`Tu nota: ${note}`}>
          <Ionicons name="document-text-outline" size={14} color={colors.textMuted} />
          <Text style={[styles.userNoteText, { color: colors.text }]}>{note}</Text>
        </View>
      )}

      {suggestion && (
        <View
          style={[styles.suggestion, { backgroundColor: colors.primaryMuted }]}
          accessibilityLabel={`Sugerencia: ${formatSuggestion(suggestion, exercise, unit)}`}
        >
          <Ionicons
            name={suggestion.action === 'increase_weight' ? 'trending-up' : suggestion.action === 'start' ? 'flag-outline' : 'add-circle-outline'}
            size={16}
            color={colors.primary}
          />
          <Text style={[styles.suggestionText, { color: colors.primary }]}>{formatSuggestion(suggestion, exercise, unit)}</Text>
        </View>
      )}
      {suggestion?.note && <Text style={[styles.note, { color: colors.textMuted }]}>{suggestion.note}</Text>}

      <View style={styles.columns}>
        <Text style={[styles.column, styles.setColumn, { color: colors.textMuted }]}>Serie</Text>
        <Text style={[styles.column, styles.previousColumn, { color: colors.textMuted }]}>Anterior</Text>
        <Text style={[styles.column, styles.flex, { color: colors.textMuted }]}>{unit}</Text>
        <Text style={[styles.column, styles.flex, { color: colors.textMuted }]}>Reps</Text>
        {showRpe && <Text style={[styles.column, styles.rpeColumn, { color: colors.textMuted }]}>RPE</Text>}
        <Text style={[styles.column, styles.checkColumn, { color: colors.textMuted }]}>✓</Text>
        <View style={styles.removeColumn} />
      </View>

      {exercise.sets.map((set, index) => (
        <SetRow
          key={set.id}
          set={set}
          exerciseName={name}
          unit={unit}
          displayNumber={displayNumbers[index] ?? set.setNumber}
          showRpe={showRpe}
          previous={formatPreviousSet(previousSets, displayNumbers[index] ?? 0, unit)}
          onUpdate={onUpdateSet}
          onToggleComplete={onToggleSet}
          onRemove={onRemoveSet}
        />
      ))}

      <Button
        title="Agregar serie"
        icon="add"
        variant="secondary"
        onPress={() => onAddSet(exercise.exercise.id)}
      />
    </Card>
  );
}

/** Memoizada: solo se re-renderiza la tarjeta del ejercicio que cambió. */
export const ExerciseCard = memo(ExerciseCardComponent);

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontSize: fontSize.lg, fontWeight: '700', letterSpacing: -0.2 },
  progressPill: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  progress: { fontSize: fontSize.xs, fontWeight: '700' },
  options: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -spacing.sm },
  meta: { fontSize: fontSize.xs },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  suggestionText: { flex: 1, fontSize: fontSize.sm, fontWeight: '600' },
  note: { fontSize: fontSize.xs, fontStyle: 'italic' },
  userNote: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, borderRadius: radius.md, padding: spacing.md },
  userNoteText: { flex: 1, fontSize: fontSize.sm },
  columns: { flexDirection: 'row', gap: 6, paddingHorizontal: spacing.xs, marginTop: spacing.xs },
  column: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textAlign: 'center', textTransform: 'uppercase' },
  setColumn: { width: SET_ROW_COLUMNS.set },
  previousColumn: { width: SET_ROW_COLUMNS.previous },
  checkColumn: { width: SET_ROW_COLUMNS.check },
  rpeColumn: { width: SET_ROW_COLUMNS.rpe },
  superset: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  supersetText: { fontSize: fontSize.xs, fontWeight: '800', textTransform: 'uppercase' },
  removeColumn: { width: SET_ROW_COLUMNS.remove },
  flex: { flex: 1 },
});
