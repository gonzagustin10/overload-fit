import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { useExerciseStore } from '../../store/useExerciseStore';
import { spacing, useTheme } from '../../theme/theme';
import { EQUIPMENT_TYPES, MUSCLE_GROUPS, type Exercise } from '../../types/types';
import { filterExercises } from '../../utils/exerciseSearch';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

interface ExerciseFilterBarProps {
  query: string;
  onQueryChange: (query: string) => void;
}

/**
 * Búsqueda + chips de grupo muscular y de equipamiento conectados a useExerciseStore.
 * Medidas de v0: buscador h-11 rounded-xl, chips de grupo h-9 redondos, chips de equipo h-8 rounded-lg.
 */
export function ExerciseFilterBar({ query, onQueryChange }: ExerciseFilterBarProps) {
  const { colors } = useTheme();
  const selectedMuscleGroup = useExerciseStore((s) => s.selectedMuscleGroup);
  const selectedEquipment = useExerciseStore((s) => s.selectedEquipment);
  const setEquipment = useExerciseStore((s) => s.setEquipment);
  const loadExercises = useExerciseStore((s) => s.loadExercises);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Ionicons name="search-outline" size={16} color={colors.textMuted} style={styles.searchIcon} />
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
            onPress={() => loadExercises(selectedMuscleGroup === group ? null : group)}
          />
        ))}
      </ScrollView>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        accessibilityLabel="Filtrar por equipamiento"
      >
        {EQUIPMENT_TYPES.map((equipment) => {
          const active = selectedEquipment === equipment;
          return (
            <Pressable
              key={equipment}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setEquipment(active ? null : equipment)}
              style={[
                styles.equipChip,
                active
                  ? { backgroundColor: colors.primaryMuted, borderColor: colors.primary }
                  : { backgroundColor: colors.surfaceMuted, borderColor: 'transparent' },
              ]}
            >
              <Text style={[styles.equipLabel, { color: active ? colors.primaryStrong : colors.textMuted }]}>
                {EQUIPMENT_LABELS[equipment]}
              </Text>
            </Pressable>
          );
        })}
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
  // space-y-2.5 = 10, px-4 = 16, pb-3 = 12
  container: { gap: 10, paddingBottom: 12 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: spacing.lg,
    borderWidth: 1,
    borderRadius: 12,
    height: 44,
  },
  searchIcon: { position: 'absolute', left: 14 },
  clear: { position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontSize: 15, paddingLeft: 40, paddingRight: 40, paddingVertical: 0, height: 44 },
  chips: { paddingHorizontal: spacing.lg, gap: 8 },
  equipChip: { height: 32, borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  equipLabel: { fontSize: 12, fontWeight: '600' },
});
