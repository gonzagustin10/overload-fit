import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { StateView } from '../../../components/ui/StateView';
import { useRoutineStore } from '../../../store/useRoutineStore';
import { fontSize, spacing, useTheme } from '../../../theme/theme';
import type { SplitWithDays } from '../../../types/types';
import { SPLIT_TEMPLATES } from '../../../utils/splitTemplates';

export default function RoutinesScreen() {
  const { colors } = useTheme();
  const allSplits = useRoutineStore((s) => s.allSplits);
  const isLoading = useRoutineStore((s) => s.isLoading);
  const error = useRoutineStore((s) => s.error);
  const loadAllSplits = useRoutineStore((s) => s.loadAllSplits);
  const setActiveSplit = useRoutineStore((s) => s.setActiveSplit);

  const [activatingId, setActivatingId] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      void loadAllSplits();
    }, [loadAllSplits]),
  );

  const handleActivate = async (splitId: string) => {
    setActivatingId(splitId);
    try {
      await setActiveSplit(splitId);
    } catch {
      // El error queda en el store y se muestra arriba de la lista.
    } finally {
      setActivatingId(null);
    }
  };

  const renderSplit = ({ item }: { item: SplitWithDays }) => {
    const exerciseCount = item.days.reduce((total, day) => total + day.exercises.length, 0);
    return (
      <Card highlighted={item.isActive}>
        <View style={styles.header}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {item.name}
          </Text>
          {item.isActive && <Badge label="Activa" tone="primary" />}
        </View>
        <Text style={[styles.meta, { color: colors.textMuted }]}>
          {SPLIT_TEMPLATES[item.template].name} · {item.days.length} días · {exerciseCount} ejercicios
        </Text>
        <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={2}>
          {item.days.map((d) => d.name).join(' · ')}
        </Text>
        <View style={styles.actions}>
          <Button
            title="Editar"
            icon="create-outline"
            variant="secondary"
            onPress={() => router.push(`/routines/${item.id}/edit`)}
          />
          {!item.isActive && (
            <Button
              title="Usar esta rutina"
              variant="secondary"
              loading={activatingId === item.id}
              onPress={() => handleActivate(item.id)}
              style={styles.flex}
            />
          )}
        </View>
      </Card>
    );
  };

  return (
    <FlatList
      data={allSplits}
      keyExtractor={(split) => split.id}
      renderItem={renderSplit}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadAllSplits} />}
      ListHeaderComponent={
        <View style={styles.listHeader}>
          <Button title="Crear nuevo split" icon="add" onPress={() => router.push('/routines/new')} />
          {error && <Text style={[styles.meta, { color: colors.danger }]}>{error}</Text>}
        </View>
      }
      ListEmptyComponent={
        isLoading ? null : (
          <StateView
            icon="calendar-outline"
            title="Sin rutinas"
            message="Elegí una estructura (Torso/Pierna, PPL, Full Body…) y asigná tus ejercicios."
          />
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.md, flexGrow: 1 },
  listHeader: { gap: spacing.sm, marginBottom: spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontSize: fontSize.lg, fontWeight: '700' },
  meta: { fontSize: fontSize.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  flex: { flex: 1 },
});
