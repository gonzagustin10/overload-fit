import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useExerciseStore } from '../../store/useExerciseStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { MUSCLE_GROUPS, type Exercise } from '../../types/types';
import { normalizeSearch } from '../../utils/format';
import { MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { Chip } from '../ui/Chip';

interface ExerciseFilterBarProps {
  query: string;
  onQueryChange: (query: string) => void;
}

/** Búsqueda + chips de grupo muscular conectados a useExerciseStore. */
export function ExerciseFilterBar({ query, onQueryChange }: ExerciseFilterBarProps) {
  const { colors } = useTheme();
  const selectedMuscleGroup = useExerciseStore((s) => s.selectedMuscleGroup);
  const loadExercises = useExerciseStore((s) => s.loadExercises);

  return (
    <View style={styles.container}>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search" size={18} color={colors.textMuted} />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder="Buscar ejercicio"
          placeholderTextColor={colors.textMuted}
          accessibilityLabel="Buscar ejercicio"
          style={[styles.input, { color: colors.text }]}
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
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
    </View>
  );
}

/** Lista visible del store filtrada por nombre, sin distinguir acentos ni mayúsculas. */
export function useFilteredExercises(query: string): Exercise[] {
  const exercises = useExerciseStore((s) => s.exercises);
  return useMemo(() => {
    const q = normalizeSearch(query);
    return q ? exercises.filter((e) => normalizeSearch(e.name).includes(q)) : exercises;
  }, [exercises, query]);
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
  },
  input: { flex: 1, fontSize: fontSize.md, paddingVertical: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xs },
});
