import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { StateView } from '../../../components/ui/StateView';
import { useRoutineStore } from '../../../store/useRoutineStore';
import { fontSize, spacing, useTheme } from '../../../theme/theme';
import type { SplitWithDays } from '../../../types/types';
import { SPLIT_TEMPLATES } from '../../../utils/splitTemplates';
import { Text } from '../../../components/ui/Text';

export default function RoutinesScreen() {
  const { colors } = useTheme();
  const allSplits = useRoutineStore((s) => s.allSplits);
  const isLoading = useRoutineStore((s) => s.isLoading);
  const error = useRoutineStore((s) => s.error);
  const loadAllSplits = useRoutineStore((s) => s.loadAllSplits);
  const setActiveSplit = useRoutineStore((s) => s.setActiveSplit);
  const deleteSplit = useRoutineStore((s) => s.deleteSplit);

  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<SplitWithDays | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!toDelete) return;
    setIsDeleting(true);
    try {
      await deleteSplit(toDelete.id);
    } catch {
      // El error queda en el store y se muestra arriba de la lista.
    } finally {
      setIsDeleting(false);
      setToDelete(null);
    }
  };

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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Eliminar ${item.name}`}
            onPress={() => setToDelete(item)}
            hitSlop={10}
          >
            <Ionicons name="trash-outline" size={20} color={colors.danger} />
          </Pressable>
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
    <>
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
      <ConfirmDialog
        visible={toDelete !== null}
        title={`¿Eliminar "${toDelete?.name ?? ''}"?`}
        message={
          toDelete?.isActive
            ? 'Es tu rutina activa: después vas a tener que elegir otra. Tu historial de entrenamientos se conserva.'
            : 'Tu historial de entrenamientos se conserva.'
        }
        confirmLabel="Eliminar"
        confirmVariant="danger"
        loading={isDeleting}
        onConfirm={() => void handleDelete()}
        onCancel={() => setToDelete(null)}
      />
    </>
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
