import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useExerciseStore } from '../../store/useExerciseStore';
import { MAX_DRAFT_DAYS, useRoutineStore, type RoutineDraft } from '../../store/useRoutineStore';
import { fontFamily, fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { Exercise } from '../../types/types';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import { MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { isLinkedWithNext } from '../../utils/supersets';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { DraggableChipRow } from '../ui/DraggableChipRow';
import { StateView } from '../ui/StateView';
import { TextField } from '../ui/TextField';
import { DraggableList } from './DraggableList';
import { ExercisePickerModal } from './ExercisePickerModal';
import { getGripOptions } from '../../data/exerciseGrips';
import { RoutineExerciseEditor } from './RoutineExerciseEditor';
import { Text } from '../ui/Text';

interface DaysStepProps {
  draft: RoutineDraft;
}

/** Paso 2: navegar los días, renombrarlos/agregarlos/quitarlos y asignar ejercicios. */
export function DaysStep({ draft }: DaysStepProps) {
  const { colors } = useTheme();
  const catalog = useExerciseStore((s) => s.catalog);
  const {
    updateDraftDetails,
    renameDraftDay,
    addDayToDraft,
    removeDayFromDraft,
    moveDayInDraft,
    addExerciseToDraft,
    updateExerciseInDraft,
    removeExerciseFromDraft,
    moveExerciseInDraft,
    toggleSupersetInDraft,
  } = useRoutineStore.getState();

  /** Lleva un ejercicio a una posición moviéndolo de a un lugar (cada paso normaliza las superseries). */
  const moveExerciseTo = (dayId: string, exerciseId: string, fromIndex: number, toIndex: number) => {
    const direction = toIndex > fromIndex ? 1 : -1;
    for (let i = 0; i < Math.abs(toIndex - fromIndex); i += 1) moveExerciseInDraft(dayId, exerciseId, direction);
  };

  const [selectedDayId, setSelectedDayId] = useState(draft.days[0]?.id ?? null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const day = draft.days.find((d) => d.id === selectedDayId) ?? draft.days[0];
  const [draggingDay, setDraggingDay] = useState(false);
  const selectedIds = useMemo(() => new Set(day?.exercises.map((e) => e.exerciseId)), [day]);

  /** Ejecuta una acción del borrador mostrando su error (ej. límites de días). */
  const run = (action: () => void) => {
    try {
      action();
      setActionError(null);
    } catch (error) {
      setActionError(getFriendlyErrorMessage(error));
    }
  };

  const toggleExercise = (exercise: Exercise) => {
    if (!day) return;
    run(() =>
      selectedIds.has(exercise.id)
        ? removeExerciseFromDraft(day.id, exercise.id)
        : addExerciseToDraft(day.id, exercise.id),
    );
  };

  return (
    <View style={styles.container}>
      <View>
        <Text style={[styles.nameLabel, { color: colors.textMuted }]}>Nombre de la rutina</Text>
        <TextInput
          value={draft.name}
          onChangeText={(name) => updateDraftDetails({ name })}
          maxLength={80}
          accessibilityLabel="Nombre de la rutina"
          placeholderTextColor={colors.textMuted}
          style={[styles.nameInput, { color: colors.text, backgroundColor: colors.surface, borderColor: colors.border }]}
        />
      </View>

      <Text style={[styles.hint, { color: colors.textMuted }]}>
        Arrastrá desde <Ionicons name="reorder-three" size={14} color={colors.textMuted} /> para reordenar los ejercicios.
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!draggingDay}
        contentContainerStyle={styles.dayTabs}
      >
        <DraggableChipRow
          items={draft.days.map((d) => ({
            id: d.id,
            label: `${d.name || 'Sin nombre'} (${d.exercises.length})`,
          }))}
          selectedId={day?.id ?? null}
          onSelect={setSelectedDayId}
          onMove={(dayId, toIndex) => moveDayInDraft(dayId, toIndex)}
          onDragChange={setDraggingDay}
        />
        {draft.days.length < MAX_DRAFT_DAYS && (
          <Chip label="+ Día" onPress={() => run(() => setSelectedDayId(addDayToDraft()))} />
        )}
      </ScrollView>

      {draft.days.length > 1 && (
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Mantené presionado un día y arrastralo para cambiar el orden.
        </Text>
      )}
      {actionError && <Text style={[styles.caption, { color: colors.danger }]}>{actionError}</Text>}

      {day && (
        <>
          <View style={styles.dayHeader}>
            <View style={styles.flex}>
              <TextField
                label="Nombre del día"
                value={day.name}
                onChangeText={(name) => renameDraftDay(day.id, name)}
                maxLength={60}
                error={day.name.trim().length === 0 ? 'El día necesita un nombre.' : null}
              />
            </View>
            <Button
              title="Quitar día"
              icon="trash-outline"
              variant="secondary"
              disabled={draft.days.length <= 1}
              onPress={() => run(() => removeDayFromDraft(day.id))}
              style={styles.removeDay}
            />
          </View>

          {day.exercises.length === 0 ? (
            <StateView
              icon="barbell-outline"
              title="Sin ejercicios"
              message={`Agregá los ejercicios que vas a hacer en "${day.name || 'este día'}".`}
            />
          ) : (
            <DraggableList
              items={day.exercises}
              getId={(e) => e.exerciseId}
              onMove={(exerciseId, toIndex) =>
                moveExerciseTo(
                  day.id,
                  exerciseId,
                  day.exercises.findIndex((x) => x.exerciseId === exerciseId),
                  toIndex,
                )
              }
              renderItem={(e, index, handle) => {
                const exercise = catalog[e.exerciseId];
                const isLast = index === day.exercises.length - 1;
                const linked = isLinkedWithNext(day.exercises, index);
                return (
                  <View style={styles.exerciseBlock}>
                    <RoutineExerciseEditor
                      name={exercise?.name ?? 'Ejercicio'}
                      subtitle={exercise ? MUSCLE_GROUP_LABELS[exercise.muscleGroup] : undefined}
                      equipment={exercise?.equipment}
                      config={e}
                      gripOptions={exercise ? getGripOptions(exercise) : null}
                      index={index}
                      total={day.exercises.length}
                      onChange={(config) => updateExerciseInDraft(day.id, e.exerciseId, config)}
                      onMove={(direction) => moveExerciseInDraft(day.id, e.exerciseId, direction)}
                      dragHandle={handle}
                      onRemove={() => removeExerciseFromDraft(day.id, e.exerciseId)}
                    />
                    {!isLast && (
                      <Pressable
                        accessibilityRole="switch"
                        accessibilityState={{ checked: linked }}
                        accessibilityLabel="Superserie con el siguiente ejercicio"
                        accessibilityHint="Se hacen alternados, sin descanso entre ellos."
                        onPress={() => toggleSupersetInDraft(day.id, index)}
                        hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                        style={[
                          styles.link,
                          {
                            borderColor: linked ? colors.primary : colors.border,
                          },
                          linked && { backgroundColor: colors.primaryMuted },
                        ]}
                      >
                        <Ionicons
                          name={linked ? 'link' : 'unlink-outline'}
                          size={16}
                          color={linked ? colors.primary : colors.textMuted}
                        />
                        <Text
                          style={[
                            styles.linkText,
                            {
                              color: linked ? colors.primary : colors.textMuted,
                            },
                          ]}
                        >
                          {linked ? 'En superserie con el siguiente' : 'Hacer superserie con el siguiente'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              }}
            />
          )}

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Agregar ejercicio"
            onPress={() => setPickerOpen(true)}
            style={({ pressed }) => [
              styles.addExercise,
              { borderColor: `${colors.primary}80` },
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="add" size={20} color={colors.primary} />
            <Text style={[styles.addExerciseText, { color: colors.primary }]}>Agregar ejercicio</Text>
          </Pressable>

          <ExercisePickerModal
            visible={pickerOpen}
            dayName={day.name}
            selectedIds={selectedIds}
            onToggle={toggleExercise}
            onClose={() => setPickerOpen(false)}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  nameLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6, paddingHorizontal: spacing.xs },
  nameInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    fontSize: fontSize.md,
    fontFamily: fontFamily.semibold,
  },
  hint: { fontSize: 12, paddingHorizontal: spacing.xs },
  flex: { flex: 1 },
  caption: { fontSize: fontSize.sm },
  dayTabs: { gap: spacing.sm, paddingVertical: spacing.xs },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  removeDay: { marginTop: 22 },
  exerciseBlock: { gap: spacing.sm },
  addExercise: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: radius.md,
  },
  addExerciseText: { fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.7 },
  link: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  linkText: { fontSize: fontSize.xs, fontWeight: '700' },
});
