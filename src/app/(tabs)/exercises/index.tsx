import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { ExerciseFilterBar, useFilteredExercises } from '../../../components/exercises/ExerciseFilterBar';
import { ExerciseThumb } from '../../../components/exercises/ExerciseThumb';
import { ExerciseListSkeleton } from '../../../components/exercises/Skeleton';
import { Badge } from '../../../components/ui/Badge';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { StateView } from '../../../components/ui/StateView';
import { Text } from '../../../components/ui/Text';
import { useExerciseStore } from '../../../store/useExerciseStore';
import { spacing, useTheme } from '../../../theme/theme';
import type { Exercise } from '../../../types/types';
import { EQUIPMENT_LABELS, MUSCLE_GROUP_LABELS } from '../../../utils/labels';

function goBack() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

export default function ExercisesScreen() {
  const { colors } = useTheme();
  const isLoading = useExerciseStore((s) => s.isLoading);
  const error = useExerciseStore((s) => s.error);
  const total = useExerciseStore((s) => s.exercises.length);
  const loadExercises = useExerciseStore((s) => s.loadExercises);
  const setEquipment = useExerciseStore((s) => s.setEquipment);

  const [query, setQuery] = useState('');
  const filtered = useFilteredExercises(query);

  useEffect(() => {
    void loadExercises();
  }, [loadExercises]);

  const reset = () => {
    setQuery('');
    setEquipment(null);
    void loadExercises(null);
  };

  // Las filas forman un Panel (rounded-2xl, borde, divisores): bordes y esquinas según la posición.
  const renderExercise = ({ item, index }: { item: Exercise; index: number }) => {
    const first = index === 0;
    const last = index === filtered.length - 1;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${item.name}. Ver récords, guía e historial`}
        onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: item.id } })}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: pressed ? colors.surfaceMuted : colors.surface,
            borderColor: colors.border,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderTopWidth: 1,
            borderBottomWidth: last ? 1 : 0,
            borderTopLeftRadius: first ? 16 : 0,
            borderTopRightRadius: first ? 16 : 0,
            borderBottomLeftRadius: last ? 16 : 0,
            borderBottomRightRadius: last ? 16 : 0,
          },
        ]}
      >
        <ExerciseThumb equipment={item.equipment} />
        <View style={styles.info}>
          <View style={styles.nameRow}>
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
      </Pressable>
    );
  };

  const empty = error ? (
    <StateView
      icon="alert-circle-outline"
      title="No se pudieron cargar los ejercicios"
      message={error}
      actionLabel="Reintentar"
      onAction={() => loadExercises()}
    />
  ) : (
    <View style={[styles.emptyBox, { borderColor: colors.border }]}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name="search-outline" size={28} color={colors.primaryStrong} />
      </View>
      <View style={styles.emptyText}>
        <Text style={[styles.emptyTitle, { color: colors.text }]}>Sin resultados</Text>
        <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
          {`No encontramos ejercicios para "${query.trim() || 'estos filtros'}".`}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={reset}
        style={({ pressed }) => [styles.secondaryBtn, { backgroundColor: colors.surfaceMuted, opacity: pressed ? 0.8 : 1 }]}
      >
        <Text style={[styles.secondaryLabel, { color: colors.text }]}>Limpiar filtros</Text>
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <FlatList
        data={filtered}
        keyExtractor={(exercise) => exercise.id}
        renderItem={renderExercise}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={isLoading && filtered.length > 0} onRefresh={() => loadExercises()} />}
        ListHeaderComponent={
          <View>
            <ScreenHeader title="Ejercicios" subtitle={`${total} ejercicios en el catálogo`} back={goBack} />
            <ExerciseFilterBar query={query} onQueryChange={setQuery} />
            {filtered.length > 0 && (
              <Text style={[styles.count, { color: colors.textMuted }]} accessibilityLiveRegion="polite">
                {filtered.length} {filtered.length === 1 ? 'resultado' : 'resultados'}
              </Text>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.pad}>{isLoading ? <ExerciseListSkeleton /> : empty}</View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  list: { paddingBottom: 24, flexGrow: 1 },
  pad: { paddingHorizontal: spacing.lg },
  count: { fontSize: 12, marginBottom: 8, paddingHorizontal: spacing.lg + 4 },
  // ExerciseListItem: min-h-14, px-3, py-2, gap-3
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginHorizontal: spacing.lg,
  },
  info: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  meta: { fontSize: 12 },
  // EmptyState de v0
  emptyBox: {
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingHorizontal: 24,
    paddingVertical: 40,
  },
  emptyIcon: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  emptyText: { gap: 4, alignItems: 'center' },
  emptyTitle: { fontSize: 16, fontWeight: '600' },
  emptyDesc: { fontSize: 14, textAlign: 'center' },
  secondaryBtn: { height: 44, borderRadius: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  secondaryLabel: { fontSize: 14, fontWeight: '600' },
});
