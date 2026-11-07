import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';

import { RoutineMenu } from '../../../components/routine/RoutineMenu';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { ScreenHeader } from '../../../components/ui/ScreenHeader';
import { SectionTitle } from '../../../components/ui/SectionTitle';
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
    const exerciseNames = item.days.flatMap((day) => day.exercises.map((e) => e.exercise.name)).join(', ');
    const muscles = getRoutineMuscles(item);
    const lastAt = getLastTrainedAt(item, workouts);
    const suggested = getSuggestedDayForSplit(item, workouts);
    const playDisabled = !suggested || (startingId !== null && startingId !== item.id);
    return (
      <Card highlighted={item.isActive} style={styles.card}>
        <View style={styles.header}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Editar ${item.name}`}
            onPress={() => router.push(`/routines/${item.id}/edit`)}
            style={styles.titleBlock}
          >
            <View style={styles.titleRow}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                {item.name}
              </Text>
              {item.isActive && <Badge label="Activa" tone="primary" />}
            </View>
            <Text style={[styles.meta, { color: colors.textMuted }]}>
              {activatingId === item.id ? 'Activando… · ' : ''}
              {exerciseCount} ejercicios · {lastAt ? formatRelativeDate(lastAt) : 'Sin entrenar'}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Opciones de ${item.name}`}
            onPress={() => setMenuFor(item)}
            hitSlop={4}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}
          >
            <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
          </Pressable>
        </View>
        {exerciseNames.length > 0 && (
          <Text style={[styles.names, { color: colors.textMuted }]} numberOfLines={1}>
            {exerciseNames}
          </Text>
        )}
        <View style={styles.footerRow}>
          <View style={styles.muscles}>
            {muscles.map((m) => (
              <View key={m} style={[styles.muscleBadge, { backgroundColor: colors.surfaceMuted }]}>
                <Text style={[styles.muscleText, { color: colors.text }]}>{MUSCLE_GROUP_LABELS[m]}</Text>
              </View>
            ))}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={suggested ? `Empezar ${item.name} · ${suggested.name}` : `Empezar ${item.name}`}
            accessibilityState={{ disabled: playDisabled, busy: startingId === item.id }}
            disabled={playDisabled}
            onPress={() => void handlePlay(item)}
            style={({ pressed }) => [
              styles.play,
              { backgroundColor: colors.primary },
              pressed && { transform: [{ scale: 0.9 }] },
              playDisabled && styles.disabled,
            ]}
          >
            {startingId === item.id ? (
              <ActivityIndicator color={colors.primaryText} />
            ) : (
              <Ionicons name="play" size={16} color={colors.primaryText} />
            )}
          </Pressable>
        </View>
      </Card>
    );
  };

  const shownError = error ?? startError;

  return (
    <>
      <ScreenHeader
        title="Rutinas"
        subtitle={`${allSplits.length} rutinas guardadas`}
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ejercicios"
            onPress={() => router.push('/exercises')}
            style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
          >
            <Ionicons name="library-outline" size={16} color={colors.primary} />
            <Text style={[styles.headerActionText, { color: colors.primary }]}>Ejercicios</Text>
          </Pressable>
        }
      />
      <FlatList
        data={allSplits}
        keyExtractor={(split) => split.id}
        renderItem={renderSplit}
        contentContainerStyle={styles.list}
        ItemSeparatorComponent={Separator}
        refreshControl={<RefreshControl refreshing={isLoading} onRefresh={loadAllSplits} />}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Button title="Crear rutina" icon="add" size="lg" fullWidth onPress={() => router.push('/routines/new')} />
            <View>
              <SectionTitle>Mis rutinas</SectionTitle>
              {shownError && <Text style={[styles.meta, { color: colors.danger }]}>{shownError}</Text>}
            </View>
          </View>
        }
        ListEmptyComponent={
          isLoading ? null : (
            <View style={[styles.empty, { borderColor: colors.border }]}>
              <View style={[styles.emptyIcon, { backgroundColor: colors.primaryMuted }]}>
                <Ionicons name="clipboard-outline" size={28} color={colors.primaryStrong} />
              </View>
              <Text style={[styles.emptyTitle, { color: colors.text }]}>Todavía no tenés rutinas</Text>
              <Text style={[styles.emptyDesc, { color: colors.textMuted }]}>
                Creá tu primera rutina o arrancá con uno de los planes predefinidos.
              </Text>
            </View>
          )
        }
        ListFooterComponent={
          <View style={styles.plans}>
            <SectionTitle>Planes predefinidos</SectionTitle>
            <View style={[styles.planPanel, { backgroundColor: colors.surface, borderColor: colors.border }]}>
              {PLAN_TEMPLATES.map((plan, i) => (
                <Pressable
                  key={plan.id}
                  accessibilityRole="button"
                  accessibilityLabel={`Crear rutina con el plan ${plan.name}`}
                  onPress={() => router.push({ pathname: '/routines/new', params: { plan: plan.id } })}
                  style={({ pressed }) => [
                    styles.planRow,
                    i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                    pressed && { backgroundColor: colors.surfaceMuted },
                  ]}
                >
                  <View style={[styles.daysTile, { backgroundColor: colors.primaryMuted }]}>
                    <Text mono style={[styles.daysTileText, { color: colors.primaryStrong }]}>
                      {plan.daysPerWeek}d
                    </Text>
                  </View>
                  <View style={styles.planInfo}>
                    <Text style={[styles.planName, { color: colors.text }]}>{plan.name}</Text>
                    <Text style={[styles.planDesc, { color: colors.textMuted }]} numberOfLines={1}>
                      {plan.description}
                    </Text>
                    <View style={styles.planMeta}>
                      <View style={[styles.levelChip, { backgroundColor: colors.surfaceMuted }]}>
                        <Text style={[styles.planMetaText, { color: colors.textMuted }]}>
                          {plan.level === 'beginner' ? 'Principiante' : 'Intermedio'}
                        </Text>
                      </View>
                      <Ionicons name="calendar-outline" size={12} color={colors.textMuted} />
                      <Text style={[styles.planMetaText, { color: colors.textMuted }]}>
                        {plan.daysPerWeek} días / semana
                      </Text>
                    </View>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                </Pressable>
              ))}
            </View>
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

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, flexGrow: 1 },
  listHeader: { gap: spacing.xl, marginBottom: 0 },
  separator: { height: 10 },
  headerAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: spacing.sm },
  headerActionText: { fontSize: fontSize.sm, fontWeight: '600' },
  card: { gap: 0, padding: spacing.lg, borderRadius: 16 },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  titleBlock: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flexShrink: 1, fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 2 },
  iconButton: { width: 44, height: 44, marginTop: -8, marginRight: -8, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.5 },
  names: { fontSize: 13, marginTop: spacing.sm },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  muscles: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  muscleBadge: { height: 24, borderRadius: 6, paddingHorizontal: spacing.sm, justifyContent: 'center' },
  muscleText: { fontSize: 12, fontWeight: '500' },
  play: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  empty: {
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: 16,
    paddingHorizontal: spacing.xl,
    paddingVertical: 40,
  },
  emptyIcon: { width: 56, height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: fontSize.md, fontWeight: '600', textAlign: 'center' },
  emptyDesc: { fontSize: fontSize.sm, textAlign: 'center' },
  plans: { marginTop: spacing.xl },
  planPanel: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  planRow: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  planInfo: { flex: 1, minWidth: 0 },
  planName: { fontSize: fontSize.md, fontWeight: '600' },
  planDesc: { fontSize: 12 },
  planMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  levelChip: { borderRadius: 4, paddingHorizontal: 6, paddingVertical: 2, marginRight: 4 },
  planMetaText: { fontSize: 11, fontWeight: '600' },
  daysTile: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  daysTileText: { fontSize: fontSize.sm, fontWeight: '800' },
});
