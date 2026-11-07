import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useExerciseStore } from '../../store/useExerciseStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { EQUIPMENT_TYPES, MUSCLE_GROUPS, type Exercise } from '../../types/types';
import { filterExercises } from '../../utils/exerciseSearch';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { Chip } from '../ui/Chip';

interface ExerciseFilterBarProps {
  query: string;
  onQueryChange: (query: string) => void;
}

/** Búsqueda + chips de grupo muscular y de equipamiento conectados a useExerciseStore. */
export function ExerciseFilterBar({ query, onQueryChange }: ExerciseFilterBarProps) {
  const { colors } = useTheme();
  const selectedMuscleGroup = useExerciseStore((s) => s.selectedMuscleGroup);
  const selectedEquipment = useExerciseStore((s) => s.selectedEquipment);
  const setEquipment = useExerciseStore((s) => s.setEquipment);
  const loadExercises = useExerciseStore((s) => s.loadExercises);

  return (
    <View style={styles.container}>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder="Buscar por nombre o músculo"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Buscar ejercicio por nombre o músculo"
          style={[styles.input, { color: colors.text }]}
          autoCorrect={false}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable
            onPress={() => onQueryChange('')}
            accessibilityRole="button"
            accessibilityLabel="Borrar búsqueda"
            style={styles.clear}
            hitSlop={4}
          >
            <Ionicons name="close" size={16} color={colors.textMuted} />
          </Pressable>
        )}
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        accessibilityLabel="Filtrar por grupo muscular"
      >
        <Chip label="Todos" selected={selectedMuscleGroup === null} onPress={() => loadExercises(null)} />
        {MUSCLE_GROUPS.map((group) => (
          <Chip
            key={group}
            label={MUSCLE_GROUP_LABELS[group]}
            selected={selectedMuscleGroup === group}
            onPress={() => loadExercises(group)}
          />
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        accessibilityLabel="Filtrar por equipamiento"
      >
        <Chip label="Todo el equipo" selected={selectedEquipment === null} onPress={() => setEquipment(null)} />
        {EQUIPMENT_TYPES.map((equipment) => (
          <Chip
            key={equipment}
            label={EQUIPMENT_LABELS[equipment]}
            selected={selectedEquipment === equipment}
            onPress={() => setEquipment(selectedEquipment === equipment ? null : equipment)}
          />
        ))}
      </ScrollView>
    </View>
  );
}

/** Lista visible del store filtrada por texto (nombre o músculo) y equipamiento. */
export function useFilteredExercises(query: string): Exercise[] {
  const exercises = useExerciseStore((s) => s.exercises);
  const equipment = useExerciseStore((s) => s.selectedEquipment);
  return useMemo(() => filterExercises(exercises, { query, equipment }), [exercises, query, equipment]);
}

const styles = StyleSheet.create({
  container: { paddingTop: spacing.md, gap: spacing.sm },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderRadius: radius.md,
    minHeight: 44,
    paddingRight: 0,
  },
  clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontSize: fontSize.md, paddingVertical: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xs },
});
