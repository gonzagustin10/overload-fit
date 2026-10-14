import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useExerciseStore } from '../../store/useExerciseStore';
import { MAX_DRAFT_DAYS, useRoutineStore, type RoutineDraft } from '../../store/useRoutineStore';
import { fontSize, spacing, useTheme } from '../../theme/theme';
import type { Exercise } from '../../types/types';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import { MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { DraggableChipRow } from '../ui/DraggableChipRow';
import { StateView } from '../ui/StateView';
import { TextField } from '../ui/TextField';
import { ExercisePickerModal } from './ExercisePickerModal';
import { RoutineExerciseEditor } from './RoutineExerciseEditor';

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
  } = useRoutineStore.getState();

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
      <TextField
        label="Nombre del split"
        value={draft.name}
        onChangeText={(name) => updateDraftDetails({ name })}
        maxLength={80}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={!draggingDay}
        contentContainerStyle={styles.dayTabs}
      >
        <DraggableChipRow
          items={draft.days.map((d) => ({ id: d.id, label: `${d.name || 'Sin nombre'} (${d.exercises.length})` }))}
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
            day.exercises.map((e, index) => {
              const exercise = catalog[e.exerciseId];
              return (
                <RoutineExerciseEditor
                  key={e.id}
                  name={exercise?.name ?? 'Ejercicio'}
                  subtitle={exercise ? MUSCLE_GROUP_LABELS[exercise.muscleGroup] : undefined}
                  config={e}
                  index={index}
                  total={day.exercises.length}
                  onChange={(config) => updateExerciseInDraft(day.id, e.exerciseId, config)}
                  onMove={(direction) => moveExerciseInDraft(day.id, e.exerciseId, direction)}
                  onRemove={() => removeExerciseFromDraft(day.id, e.exerciseId)}
                />
              );
            })
          )}

          <Button title="Agregar ejercicio" icon="add" variant="secondary" fullWidth onPress={() => setPickerOpen(true)} />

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
  container: { gap: spacing.md },
  flex: { flex: 1 },
  caption: { fontSize: fontSize.sm },
  dayTabs: { gap: spacing.sm, paddingVertical: spacing.xs },
  dayHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  removeDay: { marginTop: 22 },
});
