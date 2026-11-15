import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo, useMemo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { getGripOptions } from '../../data/exerciseGrips';
import { useExerciseNotesStore } from '../../store/useExerciseNotesStore';
import { useProfileStore } from '../../store/useProfileStore';
import { useRecordsStore } from '../../store/useRecordsStore';
import { useWorkoutStore, type ActiveExercise, type SetUpdate } from '../../store/useWorkoutStore';
import { fontFamily, fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { UUID } from '../../types/types';
import { formatDuration } from '../../utils/format';
import { describeGrip } from '../../utils/grip';
import { MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { formatPreviousSet, lastSessionSets } from '../../utils/previousSets';
import { personalRecordSetIds } from '../../utils/setPrs';
import { ExerciseThumb } from '../exercises/ExerciseThumb';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';
import { SET_ROW_COLUMNS, SetRow } from './SetRow';

interface ExerciseCardProps {
  exercise: ActiveExercise;
  /** Posición del ejercicio en la sesión (1-based) y total, para "Ejercicio X de N". */
  position: number;
  total: number;
  onUpdateSet: (setId: UUID, fields: SetUpdate) => void;
  onToggleSet: (setId: UUID, completed: boolean) => void;
  onRemoveSet: (setId: UUID) => void;
  onAddSet: (exerciseId: UUID) => void;
  /** Abre el menú del ejercicio (mover / reemplazar). */
  onOpenOptions: (exerciseId: UUID) => void;
  /** Abre la hoja para elegir el agarre (solo se ofrece en los ejercicios que lo admiten). */
  onOpenGrip: (exerciseId: UUID) => void;
}

/** Nota del ejercicio (la misma que se ve en la ficha): se guarda al salir del campo. */
function ExerciseNote({ exerciseId }: { exerciseId: UUID }) {
  const { colors } = useTheme();
  const saved = useExerciseNotesStore((s) => s.notes[exerciseId]) ?? '';
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(saved);
  const [syncedSaved, setSyncedSaved] = useState(saved);
  if (saved !== syncedSaved) {
    setSyncedSaved(saved);
    setText(saved);
  }

  if (!open && !saved) {
    return (
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.addNote}>
        <Ionicons name="create-outline" size={16} color={colors.textMuted} />
        <Text style={[styles.addNoteText, { color: colors.textMuted }]}>Agregar nota</Text>
      </Pressable>
    );
  }

  return (
    <View>
      <View style={styles.noteLabel}>
        <Ionicons name="create-outline" size={14} color={colors.textMuted} />
        <Text style={[styles.noteLabelText, { color: colors.textMuted }]}>Nota del ejercicio</Text>
      </View>
      <TextInput
        autoFocus={open && !saved}
        value={text}
        onChangeText={setText}
        onBlur={() => {
          if (text.trim() !== saved.trim()) {
            void useExerciseNotesStore.getState().save(exerciseId, text).catch(() => undefined);
          }
        }}
        multiline
        numberOfLines={2}
        maxLength={500}
        accessibilityLabel="Nota del ejercicio"
        placeholder="Ej: agarre un poco más cerrado, codos a 45°"
        placeholderTextColor={colors.textMuted}
        style={[
          styles.noteInput,
          { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border, fontFamily: fontFamily.regular },
        ]}
      />
    </View>
  );
}

function ExerciseCardComponent({
  exercise,
  position,
  total,
  onUpdateSet,
  onToggleSet,
  onRemoveSet,
  onAddSet,
  onOpenOptions,
  onOpenGrip,
}: ExerciseCardProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const showRpe = useProfileStore((s) => s.profile.rpeEnabled);
  const workoutId = useWorkoutStore((s) => s.activeWorkout?.id ?? '');
  const startedAt = useWorkoutStore((s) => s.activeWorkout?.startedAt ?? '');
  const history = useRecordsStore((s) => s.historySets[exercise.exercise.id]);
  const { grip, gripWidth } = exercise;
  const previousSets = useMemo(() => lastSessionSets(history, { grip, gripWidth }), [history, grip, gripWidth]);
  const gripOptions = getGripOptions(exercise.exercise);
  const gripLabel = describeGrip(exercise);
  const prIds = useMemo(
    () => personalRecordSetIds(history, exercise.sets, { id: workoutId, startedAt }),
    [history, exercise.sets, workoutId, startedAt],
  );
  const name = exercise.exercise.name;
  const done = exercise.sets.filter((s) => s.isCompleted).length;
  // Las de calentamiento muestran "C": la numeración cuenta solo las demás.
  let workingNumber = 0;
  const displayNumbers = exercise.sets.map((s) => (s.setType === 'warmup' ? 0 : ++workingNumber));

  return (
    <View>
      <View style={styles.header}>
        <ExerciseThumb equipment={exercise.exercise.equipment} size={48} />
        <View style={styles.flex}>
          <Text mono style={[styles.eyebrow, { color: colors.primary }]}>
            Ejercicio {position} de {total}
          </Text>
          <Pressable
            accessibilityRole="link"
            accessibilityHint="Abre la ficha del ejercicio: récords, guía e historial."
            onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: exercise.exercise.id } })}
          >
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {name}
            </Text>
          </Pressable>
          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {`${MUSCLE_GROUP_LABELS[exercise.exercise.muscleGroup]} · Descanso ${formatDuration(exercise.restSeconds)} · ${done}/${exercise.sets.length} hechas`}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Opciones de ${name}`}
          accessibilityHint="Mover o reemplazar el ejercicio en esta sesión."
          hitSlop={4}
          style={styles.options}
          onPress={() => onOpenOptions(exercise.exercise.id)}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
        </Pressable>
      </View>

      {gripOptions && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={gripLabel ? `Agarre: ${gripLabel}. Cambiar` : 'Elegir agarre'}
          accessibilityHint="Los récords y el peso sugerido se calculan por agarre."
          onPress={() => onOpenGrip(exercise.exercise.id)}
          style={({ pressed }) => [
            styles.gripPill,
            { backgroundColor: gripLabel ? colors.primaryMuted : colors.surfaceMuted },
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="hand-left-outline" size={16} color={gripLabel ? colors.primary : colors.textMuted} />
          <Text style={[styles.gripText, { color: gripLabel ? colors.primary : colors.textMuted }]} numberOfLines={1}>
            {gripLabel ? `Agarre · ${gripLabel}` : 'Elegir agarre'}
          </Text>
          <Ionicons name="chevron-down" size={14} color={gripLabel ? colors.primary : colors.textMuted} />
        </Pressable>
      )}

      <Card style={styles.card}>
        <View style={styles.columns}>
          <Text style={[styles.column, { width: SET_ROW_COLUMNS.set, color: colors.textMuted }]}>#</Text>
          <Text style={[styles.column, styles.flex, { color: colors.textMuted }]}>Anterior</Text>
          <Text style={[styles.column, styles.center, { width: SET_ROW_COLUMNS.weight, color: colors.textMuted }]}>{unit}</Text>
          <Text style={[styles.column, styles.center, { width: SET_ROW_COLUMNS.reps, color: colors.textMuted }]}>Reps</Text>
          <View style={{ width: SET_ROW_COLUMNS.check }} />
        </View>

        <View style={styles.rows}>
          {exercise.sets.map((set, index) => (
            <SetRow
              key={set.id}
              set={set}
              exerciseName={name}
              unit={unit}
              displayNumber={displayNumbers[index] ?? set.setNumber}
              showRpe={showRpe}
              isPR={prIds.has(set.id)}
              previous={formatPreviousSet(previousSets, displayNumbers[index] ?? 0, unit)}
              onUpdate={onUpdateSet}
              onToggleComplete={onToggleSet}
              onRemove={onRemoveSet}
            />
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => onAddSet(exercise.exercise.id)}
          style={({ pressed }) => [styles.addSet, { backgroundColor: colors.surfaceMuted }, pressed && styles.pressed]}
        >
          <Ionicons name="add" size={16} color={colors.text} />
          <Text style={[styles.addSetText, { color: colors.text }]}>Agregar serie</Text>
        </Pressable>
      </Card>

      <View style={styles.noteWrap}>
        <ExerciseNote exerciseId={exercise.exercise.id} />
      </View>
    </View>
  );
}

/** Memoizada: solo se re-renderiza la tarjeta del ejercicio que cambió. */
export const ExerciseCard = memo(ExerciseCardComponent);

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  eyebrow: { fontSize: 12, fontWeight: '600' },
  name: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  meta: { fontSize: 12 },
  options: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  gripPill: {
    alignSelf: 'flex-start',
    marginTop: spacing.md,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
  },
  gripText: { fontSize: fontSize.sm, fontWeight: '600', flexShrink: 1 },
  card: { marginTop: spacing.lg, padding: spacing.sm, gap: 0, borderRadius: radius.lg },
  columns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SET_ROW_COLUMNS.gap,
    paddingHorizontal: spacing.sm,
    paddingTop: 4,
    paddingBottom: spacing.sm,
  },
  column: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  rows: { gap: 4 },
  addSet: {
    marginTop: spacing.sm,
    height: 44,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addSetText: { fontSize: fontSize.sm, fontWeight: '600' },
  pressed: { opacity: 0.85, transform: [{ scale: 0.98 }] },
  noteWrap: { marginTop: spacing.md },
  addNote: { height: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4 },
  addNoteText: { fontSize: fontSize.sm, fontWeight: '600' },
  noteLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 4, marginBottom: 6 },
  noteLabelText: { fontSize: 12, fontWeight: '600' },
  noteInput: {
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    fontSize: fontSize.sm,
    minHeight: 60,
    textAlignVertical: 'top',
  },
});
