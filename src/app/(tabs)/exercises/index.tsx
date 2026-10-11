import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { Chip } from '../../../components/ui/Chip';
import { StateView } from '../../../components/ui/StateView';
import { useExerciseStore } from '../../../store/useExerciseStore';
import { fontSize, radius, spacing, useTheme } from '../../../theme/theme';
import { MUSCLE_GROUPS, type Exercise } from '../../../types/types';
import { normalizeSearch } from '../../../utils/format';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from '../../../utils/labels';

export default function ExercisesScreen() {
  const { colors } = useTheme();
  const exercises = useExerciseStore((s) => s.exercises);
  const selectedMuscleGroup = useExerciseStore((s) => s.selectedMuscleGroup);
  const isLoading = useExerciseStore((s) => s.isLoading);
  const error = useExerciseStore((s) => s.error);
  const loadExercises = useExerciseStore((s) => s.loadExercises);

  const [query, setQuery] = useState('');

  useEffect(() => {
    void loadExercises();
  }, [loadExercises]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    return q ? exercises.filter((e) => normalizeSearch(e.name).includes(q)) : exercises;
  }, [exercises, query]);

  const renderExercise = ({ item }: { item: Exercise }) => (
    <Card style={styles.card}>
      <View style={styles.row}>
        <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
          {item.name}
        </Text>
        {item.isCustom && <Badge label="Propio" tone="success" />}
      </View>
      <Text style={[styles.meta, { color: colors.textMuted }]}>
        {MUSCLE_GROUP_LABELS[item.muscleGroup]} · {EQUIPMENT_LABELS[item.equipment]}
      </Text>
    </Card>
  );

  return (
    <View style={styles.container}>
      <View style={styles.filters}>
        <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Buscar ejercicio"
            placeholderTextColor={colors.textMuted}
            style={[styles.searchInput, { color: colors.text }]}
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

      <FlatList
        data={filtered}
        keyExtractor={(exercise) => exercise.id}
        renderItem={renderExercise}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={() => loadExercises()} />}
        ListEmptyComponent={
          isLoading ? null : error ? (
            <StateView
              icon="alert-circle-outline"
              title="No se pudieron cargar los ejercicios"
              message={error}
              actionLabel="Reintentar"
              onAction={() => loadExercises()}
            />
          ) : (
            <StateView icon="search-outline" title="Sin resultados" message="Probá con otro nombre o grupo muscular." />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  filters: { paddingTop: spacing.md, gap: spacing.sm },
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
  searchInput: { flex: 1, fontSize: fontSize.md, paddingVertical: spacing.sm },
  chips: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xs },
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  card: { paddingVertical: spacing.md, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontSize: fontSize.md, fontWeight: '600' },
  meta: { fontSize: fontSize.sm },
});
