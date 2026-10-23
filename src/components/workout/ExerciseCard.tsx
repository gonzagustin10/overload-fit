import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useExerciseNotesStore } from '../../store/useExerciseNotesStore';
import { useProfileStore } from '../../store/useProfileStore';
import type { ActiveExercise, SetUpdate } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { ProgressionSuggestion, UUID } from '../../types/types';
import { formatSuggestion } from '../../utils/workoutSummary';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { SET_ROW_COLUMNS, SetRow } from './SetRow';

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
  const note = useExerciseNotesStore((s) => s.notes[exercise.exercise.id]);
  const name = exercise.exercise.name;
  const done = exercise.sets.filter((s) => s.isCompleted).length;

  return (
    <Card>
      <View style={styles.header}>
        <Pressable
          style={styles.flex}
          accessibilityRole="link"
          accessibilityHint="Abre la ficha del ejercicio: récords, guía e historial."
          onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.exercise.id } })}
        >
          <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
        </Pressable>
        <Text style={[styles.progress, { color: done === exercise.sets.length && done > 0 ? colors.success : colors.textMuted }]}>
          {done}/{exercise.sets.length}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Opciones de ${name}`}
          accessibilityHint="Mover o reemplazar el ejercicio en esta sesión."
          hitSlop={10}
          onPress={() => onOpenOptions(exercise.exercise.id)}
        >
          <Ionicons name="ellipsis-vertical" size={20} color={colors.textMuted} />
        </Pressable>
      </View>
      <Text style={[styles.meta, { color: colors.textMuted }]}>
        Objetivo {exercise.targetSets} × {exercise.repRangeMin}-{exercise.repRangeMax} reps · Descanso {exercise.restSeconds}s
      </Text>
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
        <Text style={[styles.column, styles.flex, { color: colors.textMuted }]}>{unit}</Text>
        <Text style={[styles.column, styles.flex, { color: colors.textMuted }]}>Reps</Text>
        <Text style={[styles.column, styles.checkColumn, { color: colors.textMuted }]}>✓</Text>
        <View style={styles.removeColumn} />
      </View>

      {exercise.sets.map((set) => (
        <SetRow
          key={set.id}
          set={set}
          exerciseName={name}
          unit={unit}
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
  name: { flex: 1, fontSize: fontSize.lg, fontWeight: '700' },
  progress: { fontSize: fontSize.sm, fontWeight: '700', fontVariant: ['tabular-nums'] },
  meta: { fontSize: fontSize.sm },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  suggestionText: { flex: 1, fontSize: fontSize.sm, fontWeight: '600' },
  note: { fontSize: fontSize.xs, fontStyle: 'italic' },
  userNote: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs, borderRadius: radius.sm, padding: spacing.sm },
  userNoteText: { flex: 1, fontSize: fontSize.sm },
  columns: { flexDirection: 'row', gap: spacing.sm, paddingHorizontal: spacing.xs, marginTop: spacing.xs },
  column: { fontSize: fontSize.xs, fontWeight: '600', textAlign: 'center', textTransform: 'uppercase' },
  setColumn: { width: SET_ROW_COLUMNS.set },
  checkColumn: { width: SET_ROW_COLUMNS.check },
  removeColumn: { width: SET_ROW_COLUMNS.remove },
  flex: { flex: 1 },
});
