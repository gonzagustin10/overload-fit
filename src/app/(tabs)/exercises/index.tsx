import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { ExerciseFilterBar, useFilteredExercises } from '../../../components/exercises/ExerciseFilterBar';
import { Badge } from '../../../components/ui/Badge';
import { Card } from '../../../components/ui/Card';
import { StateView } from '../../../components/ui/StateView';
import { useExerciseStore } from '../../../store/useExerciseStore';
import { fontSize, spacing, useTheme } from '../../../theme/theme';
import type { Exercise } from '../../../types/types';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from '../../../utils/labels';
import { Text } from '../../../components/ui/Text';

export default function ExercisesScreen() {
  const { colors } = useTheme();
  const isLoading = useExerciseStore((s) => s.isLoading);
  const error = useExerciseStore((s) => s.error);
  const loadExercises = useExerciseStore((s) => s.loadExercises);

  const [query, setQuery] = useState('');
  const filtered = useFilteredExercises(query);

  useEffect(() => {
    void loadExercises();
  }, [loadExercises]);

  const renderExercise = ({ item }: { item: Exercise }) => (
    <Card
      style={styles.card}
      onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: item.id } })}
      accessibilityLabel={`${item.name}. Ver récords, guía e historial`}
    >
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
      <ExerciseFilterBar query={query} onQueryChange={setQuery} />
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
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  card: { paddingVertical: spacing.md, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontSize: fontSize.md, fontWeight: '600' },
  meta: { fontSize: fontSize.sm },
});
