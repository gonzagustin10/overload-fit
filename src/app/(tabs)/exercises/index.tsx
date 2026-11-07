import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';

import { ExerciseThumb } from '../../../components/exercises/ExerciseThumb';
import { ExerciseListSkeleton } from '../../../components/exercises/Skeleton';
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
        <ExerciseThumb equipment={item.equipment} />
        <View style={styles.info}>
          <View style={styles.row}>
            <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
              {item.name}
            </Text>
            {item.isCustom && <Badge label="Propio" tone="success" />}
          </View>
          <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={1}>
            {MUSCLE_GROUP_LABELS[item.muscleGroup]} · {EQUIPMENT_LABELS[item.equipment]}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
      </View>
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
        ListHeaderComponent={
          filtered.length > 0 ? (
            <Text style={[styles.count, { color: colors.textMuted }]} accessibilityLiveRegion="polite">
              {filtered.length} {filtered.length === 1 ? 'resultado' : 'resultados'}
            </Text>
          ) : null
        }
        ListEmptyComponent={
          isLoading ? (
            <ExerciseListSkeleton />
          ) : error ? (
            <StateView
              icon="alert-circle-outline"
              title="No se pudieron cargar los ejercicios"
              message={error}
              actionLabel="Reintentar"
              onAction={() => loadExercises()}
            />
          ) : (
            <StateView icon="search-outline" title="Sin resultados" message="Probá con otro nombre, músculo o equipamiento." />
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.sm, flexGrow: 1 },
  card: { paddingVertical: spacing.sm, paddingHorizontal: spacing.md, minHeight: 60, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  info: { flex: 1, gap: 2 },
  name: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  meta: { fontSize: fontSize.xs },
  count: { fontSize: fontSize.xs, paddingHorizontal: spacing.xs, paddingBottom: spacing.xs },
});
