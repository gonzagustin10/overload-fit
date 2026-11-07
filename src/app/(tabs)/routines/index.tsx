import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { RoutineMenu } from '../../../components/routine/RoutineMenu';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { StateView } from '../../../components/ui/StateView';
import { Text } from '../../../components/ui/Text';
import { PLAN_TEMPLATES } from '../../../data/planTemplates';
import { useHistoryStore } from '../../../store/useHistoryStore';
import { useRoutineStore } from '../../../store/useRoutineStore';
import { useSettingsStore } from '../../../store/useSettingsStore';
import { useWorkoutStore } from '../../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../../theme/theme';
import type { SplitWithDays } from '../../../types/types';
import { getFriendlyErrorMessage } from '../../../utils/errorMapper';
import { MUSCLE_GROUP_LABELS } from '../../../utils/labels';
import {
  formatRelativeDate,
  getLastTrainedAt,
  getRoutineMuscles,
  getSuggestedDayForSplit,
} from '../../../utils/routineSummary';
import { SPLIT_TEMPLATES } from '../../../utils/splitTemplates';

export default function RoutinesScreen() {
  const { colors } = useTheme();
  const allSplits = useRoutineStore((s) => s.allSplits);
  const isLoading = useRoutineStore((s) => s.isLoading);
  const error = useRoutineStore((s) => s.error);
  const loadAllSplits = useRoutineStore((s) => s.loadAllSplits);
  const setActiveSplit = useRoutineStore((s) => s.setActiveSplit);
  const deleteSplit = useRoutineStore((s) => s.deleteSplit);

  const workouts = useHistoryStore((s) => s.workouts);
  const refreshHistory = useHistoryStore((s) => s.refresh);
  const activeWorkout = useWorkoutStore((s) => s.activeWorkout);
  const startWorkout = useWorkoutStore((s) => s.startWorkoutFromRoutineDay);
  const warmup = useSettingsStore((s) => s.warmupEnabled);

  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<SplitWithDays | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [menuFor, setMenuFor] = useState<SplitWithDays | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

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
      void refreshHistory();
    }, [loadAllSplits, refreshHistory]),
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

  /**
   * Empieza el día que toca de ESTA rutina (el siguiente al último que entrenaste de ella),
   * sin cambiar cuál es la activa. Si ya hay una sesión en curso, vuelve a ella.
   */
  const handlePlay = async (split: SplitWithDays) => {
    setStartError(null);
    if (activeWorkout) {
      router.push('/workout');
      return;
    }
    const day = getSuggestedDayForSplit(split, workouts);
    if (!day) return;
    setStartingId(split.id);
    try {
      await startWorkout(day.id, { warmup });
      router.push('/workout');
    } catch (e) {
      setStartError(getFriendlyErrorMessage(e));
    } finally {
      setStartingId(null);
    }
  };

  const renderSplit = ({ item }: { item: SplitWithDays }) => {
    const exerciseCount = item.days.reduce((total, day) => total + day.exercises.length, 0);
    const muscles = getRoutineMuscles(item);
    const lastAt = getLastTrainedAt(item, workouts);
    const suggested = getSuggestedDayForSplit(item, workouts);
    return (
      <Card highlighted={item.isActive} style={styles.card}>
        <View style={styles.header}>
          <View style={styles.titleBlock}>
            <View style={styles.titleRow}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {item.name}
              </Text>
              {item.isActive && <Badge label="Activa" tone="primary" />}
              {activatingId === item.id && <Text style={[styles.meta, { color: colors.textMuted }]}>Activando…</Text>}
            </View>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {SPLIT_TEMPLATES[item.template].name} ·{' '}
              <Text mono style={styles.meta}>
                {item.days.length}
              </Text>{' '}
              días ·{' '}
              <Text mono style={styles.meta}>
                {exerciseCount}
              </Text>{' '}
              ejercicios
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Más opciones de ${item.name}`}
            onPress={() => setMenuFor(item)}
            hitSlop={10}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.textMuted} />
          </Pressable>
        </View>
        <View style={styles.dayChips}>
          {item.days.map((d) => (
            <View key={d.id} style={[styles.dayChip, { backgroundColor: colors.surfaceMuted }]}>
              <Text style={[styles.dayChipText, { color: colors.textMuted }]} numberOfLines={1}>
                {d.name}
              </Text>
            </View>
          ))}
        </View>
        {muscles.length > 0 && (
          <View style={styles.dayChips}>
            {muscles.map((m) => (
              <Badge key={m} label={MUSCLE_GROUP_LABELS[m]} tone="primary" />
            ))}
          </View>
        )}
        <View style={styles.lastRow}>
          <Ionicons name="time-outline" size={14} color={colors.textMuted} />
          <Text style={[styles.meta, { color: colors.textMuted }]}>
            {lastAt ? `Última vez: ${formatRelativeDate(lastAt)}` : 'Todavía no la entrenaste'}
          </Text>
        </View>
        <Button
          title={suggested ? `Empezar · ${suggested.name}` : 'Empezar'}
          icon="play"
          fullWidth
          disabled={!suggested || (startingId !== null && startingId !== item.id)}
          loading={startingId === item.id}
          onPress={() => void handlePlay(item)}
        />
      </Card>
    );
  };

  const shownError = error ?? startError;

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
            <Button
              title="Crear nuevo split"
              icon="add"
              size="lg"
              fullWidth
              onPress={() => router.push('/routines/new')}
            />
            {allSplits.length > 0 && (
              <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Mis rutinas · {allSplits.length}</Text>
            )}
            {shownError && <Text style={[styles.meta, { color: colors.danger }]}>{shownError}</Text>}
          </View>
        }
        ListEmptyComponent={
          isLoading ? null : (
            <StateView
              icon="clipboard-outline"
              title="Sin rutinas"
              message="Elegí una estructura (Torso/Pierna, PPL, Full Body…) o empezá con un plan predefinido."
            />
          )
        }
        ListFooterComponent={
          <View style={styles.plans}>
            <Text style={[styles.sectionTitle, { color: colors.textMuted }]}>Planes predefinidos</Text>
            {PLAN_TEMPLATES.map((plan) => (
              <Card
                key={plan.id}
                onPress={() => router.push({ pathname: '/routines/new', params: { plan: plan.id } })}
                accessibilityLabel={`Crear rutina con el plan ${plan.name}`}
              >
                <View style={styles.planRow}>
                  <View style={[styles.daysTile, { backgroundColor: colors.primaryMuted }]}>
                    <Text mono style={[styles.daysTileText, { color: colors.primaryStrong }]}>
                      {plan.daysPerWeek}d
                    </Text>
                  </View>
                  <View style={styles.titleBlock}>
                    <Text style={[styles.planName, { color: colors.text }]}>{plan.name}</Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]} numberOfLines={2}>
                      {plan.level === 'beginner' ? 'Principiante' : 'Intermedio'} · {plan.description}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
                </View>
              </Card>
            ))}
          </View>
        }
      />
      <RoutineMenu
        visible={menuFor !== null}
        title={menuFor?.name ?? ''}
        onClose={() => setMenuFor(null)}
        actions={
          menuFor
            ? [
                {
                  key: 'edit',
                  label: 'Editar',
                  icon: 'create-outline',
                  onPress: () => router.push(`/routines/${menuFor.id}/edit`),
                },
                ...(menuFor.isActive
                  ? []
                  : [
                      {
                        key: 'activate',
                        label: 'Usar como activa',
                        icon: 'checkmark-circle-outline' as const,
                        onPress: () => void handleActivate(menuFor.id),
                      },
                    ]),
                {
                  key: 'delete',
                  label: 'Eliminar',
                  icon: 'trash-outline',
                  danger: true,
                  onPress: () => setToDelete(menuFor),
                },
              ]
            : []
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
  listHeader: { gap: spacing.md, marginBottom: spacing.xs },
  sectionTitle: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  card: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  titleBlock: { flex: 1, gap: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, fontSize: fontSize.lg, fontWeight: '700' },
  meta: { fontSize: fontSize.sm },
  iconButton: {
    width: 44,
    height: 44,
    marginTop: -spacing.sm,
    marginRight: -spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  dayChips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  dayChip: { borderRadius: radius.sm - 2, paddingHorizontal: spacing.sm, paddingVertical: 3, maxWidth: '100%' },
  dayChipText: { fontSize: fontSize.xs, fontWeight: '600' },
  lastRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  plans: { gap: spacing.md, marginTop: spacing.lg },
  planRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  planName: { fontSize: fontSize.md, fontWeight: '700' },
  daysTile: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  daysTileText: { fontSize: fontSize.sm, fontWeight: '700' },
});
