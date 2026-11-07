import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ActiveExercise } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { supersetLabel } from '../../utils/supersets';
import { Text } from '../ui/Text';

interface ExerciseNavigatorProps {
  exercises: readonly ActiveExercise[];
  /** Índice del ejercicio que se está viendo. */
  index: number;
  onSelect: (index: number) => void;
}

/**
 * Navegación entre ejercicios igual a la de v0: Anterior · puntos de progreso · Siguiente.
 * Los puntos también son botones para saltar, y debajo hay un enlace discreto a la lista
 * completa (función propia de la app).
 */
export function ExerciseNavigator({ exercises, index, onSelect }: ExerciseNavigatorProps) {
  const { colors } = useTheme();
  const [listOpen, setListOpen] = useState(false);
  const total = exercises.length;
  const done = (ex: ActiveExercise) => ex.sets.length > 0 && ex.sets.every((s) => s.isCompleted);
  const atStart = index <= 0;
  const atEnd = index >= total - 1;

  return (
    <View>
      <View style={styles.nav} accessibilityLabel={`Ejercicio ${index + 1} de ${total}`}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Anterior"
          accessibilityState={{ disabled: atStart }}
          disabled={atStart}
          onPress={() => onSelect(index - 1)}
          style={[styles.step, { backgroundColor: colors.surfaceMuted }, atStart && styles.disabled]}
        >
          <Ionicons name="chevron-back" size={16} color={colors.text} />
          <Text style={[styles.stepText, { color: colors.text }]}>Anterior</Text>
        </Pressable>

        <View style={styles.dots}>
          {exercises.map((ex, i) => (
            <Pressable
              key={ex.exercise.id}
              accessibilityRole="button"
              accessibilityLabel={`Ir a ${ex.exercise.name}`}
              accessibilityState={{ selected: i === index }}
              hitSlop={{ top: 14, bottom: 14, left: 4, right: 4 }}
              onPress={() => onSelect(i)}
            >
              <View
                style={[
                  styles.dot,
                  i === index
                    ? { width: 20, backgroundColor: colors.primary }
                    : { width: 6, backgroundColor: done(ex) ? colors.success : colors.surfaceMuted },
                ]}
              />
            </Pressable>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Siguiente"
          accessibilityState={{ disabled: atEnd }}
          disabled={atEnd}
          onPress={() => onSelect(index + 1)}
          style={[styles.step, { backgroundColor: colors.surfaceMuted }, atEnd && styles.disabled]}
        >
          <Text style={[styles.stepText, { color: colors.text }]}>Siguiente</Text>
          <Ionicons name="chevron-forward" size={16} color={colors.text} />
        </Pressable>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={listOpen ? 'Ocultar lista de ejercicios' : 'Ver todos los ejercicios'}
        accessibilityState={{ expanded: listOpen }}
        onPress={() => setListOpen((open) => !open)}
        style={styles.listToggle}
      >
        <Ionicons name={listOpen ? 'chevron-up' : 'list'} size={16} color={colors.textMuted} />
        <Text style={[styles.listToggleText, { color: colors.textMuted }]}>
          {listOpen ? 'Ocultar ejercicios' : `Ver todos los ejercicios (${index + 1}/${total})`}
        </Text>
      </Pressable>

      {listOpen && (
        <View style={[styles.list, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {exercises.map((ex, i) => {
            const completed = ex.sets.filter((s) => s.isCompleted).length;
            return (
              <Pressable
                key={ex.exercise.id}
                accessibilityRole="button"
                accessibilityLabel={`Elegir ${ex.exercise.name}, ${completed} de ${ex.sets.length} series`}
                accessibilityState={{ selected: i === index }}
                onPress={() => {
                  onSelect(i);
                  setListOpen(false);
                }}
                style={[styles.item, i === index && { backgroundColor: colors.primaryMuted }]}
              >
                <Ionicons
                  name={done(ex) ? 'checkmark-circle' : i === index ? 'radio-button-on' : 'ellipse-outline'}
                  size={20}
                  color={done(ex) ? colors.success : i === index ? colors.primary : colors.textMuted}
                />
                <View style={styles.flex}>
                  <Text style={[styles.itemName, { color: colors.text }]} numberOfLines={1}>
                    {ex.exercise.name}
                  </Text>
                  {ex.supersetGroup !== null && (
                    <Text style={[styles.itemSub, { color: colors.primary }]}>Superserie {supersetLabel(ex.supersetGroup)}</Text>
                  )}
                </View>
                <Text mono style={[styles.itemCount, { color: colors.textMuted }]}>
                  {completed}/{ex.sets.length}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  step: {
    flex: 1,
    height: 48,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  stepText: { fontSize: fontSize.sm, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { height: 6, borderRadius: 3 },
  listToggle: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4 },
  listToggleText: { fontSize: 12, fontWeight: '600' },
  list: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.xs },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md },
  itemName: { fontSize: 15, fontWeight: '600' },
  itemSub: { fontSize: 11, fontWeight: '700' },
  itemCount: { fontSize: 12 },
});
