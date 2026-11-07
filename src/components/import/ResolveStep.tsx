import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ImportChoice } from '../../services/importService';
import { useExerciseStore } from '../../store/useExerciseStore';
import { fontSize, spacing, useTheme } from '../../theme/theme';
import { MUSCLE_GROUPS, type Exercise } from '../../types/types';
import type { UnmatchedExercise } from '../../utils/import/analyzeImport';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { ExercisePickerModal } from '../routine/ExercisePickerModal';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

interface ResolveStepProps {
  unmatched: readonly UnmatchedExercise[];
  choices: Readonly<Record<string, ImportChoice>>;
  onChoose: (name: string, choice: ImportChoice | null) => void;
  onImport: () => void;
  onBack: () => void;
}

/** Paso 3: los ejercicios del archivo que no se emparejaron solos. Lo que no se elige se omite. */
export function ResolveStep({ unmatched, choices, onChoose, onImport, onBack }: ResolveStepProps) {
  const { colors } = useTheme();
  const catalog = useExerciseStore((s) => s.catalog);
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const [creatingFor, setCreatingFor] = useState<string | null>(null);

  const resolved = unmatched.filter((u) => choices[u.name] && choices[u.name]?.kind !== 'skip').length;
  const omitted = unmatched.length - resolved;

  const statusText = (u: UnmatchedExercise): string => {
    const choice = choices[u.name];
    if (!choice || choice.kind === 'skip') return 'Se omite';
    if (choice.kind === 'catalog') return `Se importa como: ${catalog[choice.exerciseId]?.name ?? 'ejercicio elegido'}`;
    return `Se crea como ejercicio propio (${MUSCLE_GROUP_LABELS[choice.muscleGroup]}, ${EQUIPMENT_LABELS[choice.equipment].toLowerCase()})`;
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.text }]}>Emparejá los ejercicios</Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Estos nombres no coinciden con ningún ejercicio de la app. Elegí uno parecido, creá uno propio u omitilo.
      </Text>

      {unmatched.map((u) => {
        const choice = choices[u.name];
        return (
          <Card key={u.name}>
            <Text style={[styles.name, { color: colors.text }]}>{u.name}</Text>
            <Text mono style={[styles.caption, { color: colors.textMuted }]}>
              {u.setCount} {u.setCount === 1 ? 'serie' : 'series'} en {u.workoutCount} {u.workoutCount === 1 ? 'entrenamiento' : 'entrenamientos'}
            </Text>
            <Text
              style={[styles.caption, { color: choice && choice.kind !== 'skip' ? colors.success : colors.textMuted, fontWeight: '700' }]}
              accessibilityLiveRegion="polite"
            >
              {statusText(u)}
            </Text>

            {u.suggestions.length > 0 && (
              <>
                <Text style={[styles.label, { color: colors.textMuted }]}>Parecidos</Text>
                <View style={styles.chips}>
                  {u.suggestions.map((s: Exercise) => (
                    <Chip
                      key={s.id}
                      label={s.name}
                      selected={choice?.kind === 'catalog' && choice.exerciseId === s.id}
                      onPress={() => onChoose(u.name, { kind: 'catalog', exerciseId: s.id })}
                    />
                  ))}
                </View>
              </>
            )}

            <View style={styles.chips}>
              <Button title="Buscar en la app" icon="search" variant="secondary" onPress={() => setPickerFor(u.name)} />
              <Button
                title="Crear propio"
                icon="add"
                variant="secondary"
                onPress={() => setCreatingFor(creatingFor === u.name ? null : u.name)}
              />
              <Button title="Omitir" icon="close" variant="secondary" onPress={() => onChoose(u.name, null)} />
            </View>

            {creatingFor === u.name && (
              <>
                <Text style={[styles.label, { color: colors.textMuted }]}>¿Qué músculo trabaja?</Text>
                <View style={styles.chips}>
                  {MUSCLE_GROUPS.map((muscleGroup) => (
                    <Chip
                      key={muscleGroup}
                      label={MUSCLE_GROUP_LABELS[muscleGroup]}
                      selected={choice?.kind === 'create' && choice.muscleGroup === muscleGroup}
                      onPress={() => {
                        onChoose(u.name, { kind: 'create', muscleGroup, equipment: u.equipment });
                        setCreatingFor(null);
                      }}
                    />
                  ))}
                </View>
              </>
            )}
          </Card>
        );
      })}

      <ExercisePickerModal
        visible={pickerFor !== null}
        dayName=""
        title="Elegí el ejercicio"
        subtitle={pickerFor ? `Para "${pickerFor}"` : ''}
        closeOnSelect
        selectedIds={new Set(pickerFor && choices[pickerFor]?.kind === 'catalog' ? [(choices[pickerFor] as { exerciseId: string }).exerciseId] : [])}
        onToggle={(exercise) => pickerFor && onChoose(pickerFor, { kind: 'catalog', exerciseId: exercise.id })}
        onClose={() => setPickerFor(null)}
      />

      {omitted > 0 && (
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          {omitted} {omitted === 1 ? 'ejercicio sin elegir se omite' : 'ejercicios sin elegir se omiten'}: sus series no se importan.
        </Text>
      )}
      <Button title="Importar" icon="checkmark" size="lg" fullWidth onPress={onImport} />
      <Button title="Volver" variant="secondary" fullWidth onPress={onBack} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  heading: { fontSize: fontSize.xl, fontWeight: '800' },
  caption: { fontSize: fontSize.sm },
  name: { fontSize: fontSize.md, fontWeight: '700' },
  label: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
