import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useProfileStore } from '../../store/useProfileStore';
import type { ActiveExercise } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { ProgressionSuggestion } from '../../types/types';
import { supersetLabel } from '../../utils/supersets';
import { formatSuggestion } from '../../utils/workoutSummary';
import { InjuryCaution } from '../exercises/InjuryCaution';
import { Text } from '../ui/Text';

interface ExerciseDetailsProps {
  exercise: ActiveExercise;
  suggestion: ProgressionSuggestion | undefined;
}

/**
 * Datos propios de la app que v0 no muestra (sugerencia de progresión, objetivo de la rutina,
 * superserie, precauciones por lesión). Van en una sección colapsable debajo de la navegación
 * para no alterar el layout principal de la sesión.
 */
export function ExerciseDetails({ exercise, suggestion }: ExerciseDetailsProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const [open, setOpen] = useState(true);

  return (
    <View style={[styles.wrap, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? 'Ocultar sugerencia y detalles' : 'Ver sugerencia y detalles'}
        onPress={() => setOpen((v) => !v)}
        style={styles.toggle}
      >
        <Ionicons name="bulb-outline" size={16} color={colors.textMuted} />
        <Text style={[styles.toggleText, { color: colors.textMuted }]}>Sugerencia y detalles</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textMuted} />
      </Pressable>

      {open && (
        <View style={styles.body}>
          {exercise.supersetGroup !== null && (
            <View style={styles.row}>
              <Ionicons name="link" size={14} color={colors.primary} />
              <Text style={[styles.superset, { color: colors.primary }]}>Superserie {supersetLabel(exercise.supersetGroup)}</Text>
            </View>
          )}
          <Text mono style={[styles.meta, { color: colors.textMuted }]}>
            Objetivo {exercise.targetSets} × {exercise.repRangeMin}-{exercise.repRangeMax} reps · Descanso {exercise.restSeconds}s
          </Text>
          <InjuryCaution exerciseId={exercise.exercise.id} />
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
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: spacing.md },
  toggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  toggleText: { flex: 1, fontSize: fontSize.sm, fontWeight: '600' },
  body: { gap: spacing.sm, paddingBottom: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  superset: { fontSize: fontSize.xs, fontWeight: '800', textTransform: 'uppercase' },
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
});
