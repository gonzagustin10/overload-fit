import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { ActiveExercise } from '../../store/useWorkoutStore';
import { radius, spacing, useTheme } from '../../theme/theme';
import { supersetLabel } from '../../utils/supersets';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

interface ExerciseNavigatorProps {
  exercises: readonly ActiveExercise[];
  /** Índice del ejercicio que se está viendo. */
  index: number;
  onSelect: (index: number) => void;
}

/**
 * Paginación entre ejercicios de la sesión: barra con un segmento por ejercicio, botones
 * Anterior / Siguiente y una lista desplegable para saltar a cualquiera.
 */
export function ExerciseNavigator({ exercises, index, onSelect }: ExerciseNavigatorProps) {
  const { colors } = useTheme();
  const [listOpen, setListOpen] = useState(false);
  const total = exercises.length;
  const done = (ex: ActiveExercise) => ex.sets.length > 0 && ex.sets.every((s) => s.isCompleted);

  return (
    <View style={styles.wrap}>
      <View style={styles.bar} accessibilityLabel={`Ejercicio ${index + 1} de ${total}`}>
        {exercises.map((ex, i) => (
          <Pressable
            key={ex.exercise.id}
            accessibilityRole="button"
            accessibilityLabel={`Ir a ${ex.exercise.name}`}
            accessibilityState={{ selected: i === index }}
            hitSlop={{ top: 14, bottom: 14 }}
            onPress={() => onSelect(i)}
            style={styles.segmentHit}
          >
            <View
              style={[
                styles.segment,
                { backgroundColor: i === index ? colors.primary : done(ex) ? colors.success : colors.surfaceMuted },
              ]}
            />
          </Pressable>
        ))}
      </View>

      <View style={styles.nav}>
        <Button
          title="Anterior"
          icon="chevron-back"
          variant="secondary"
          disabled={index <= 0}
          onPress={() => onSelect(index - 1)}
          style={styles.flex}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={listOpen ? 'Ocultar lista de ejercicios' : 'Ver todos los ejercicios'}
          accessibilityState={{ expanded: listOpen }}
          onPress={() => setListOpen((open) => !open)}
          style={[styles.counter, { backgroundColor: colors.surfaceMuted }]}
        >
          <Text mono style={[styles.counterText, { color: colors.text }]}>
            {index + 1}/{total}
          </Text>
          <Ionicons name={listOpen ? 'chevron-up' : 'list'} size={16} color={colors.textMuted} />
        </Pressable>
        <Button
          title="Siguiente"
          icon="chevron-forward"
          variant="secondary"
          disabled={index >= total - 1}
          onPress={() => onSelect(index + 1)}
          style={styles.flex}
        />
      </View>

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
  wrap: { gap: spacing.md },
  bar: { flexDirection: 'row', gap: 4 },
  segmentHit: { flex: 1, justifyContent: 'center', height: 20 },
  segment: { height: 6, borderRadius: 3 },
  nav: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  counter: {
    minHeight: 44,
    minWidth: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  counterText: { fontSize: 14, fontWeight: '700' },
  list: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.xs },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, borderRadius: radius.md },
  itemName: { fontSize: 15, fontWeight: '600' },
  itemSub: { fontSize: 11, fontWeight: '700' },
  itemCount: { fontSize: 12 },
});
