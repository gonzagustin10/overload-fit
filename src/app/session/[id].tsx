import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ComponentProps } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card } from '../../components/ui/Card';
import { LoadingView, StateView } from '../../components/ui/StateView';
import { SetPill } from '../../components/workout/SetPill';
import { getRepositories } from '../../db/repositories';
import { requireUserId } from '../../store/useAuthStore';
import { useProfileStore } from '../../store/useProfileStore';
import { toErrorMessage } from '../../store/storeUtils';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { WorkoutDetail } from '../../types/types';
import { formatKg, formatWeight, minutesBetween } from '../../utils/format';
import { RECORD_LABELS } from '../../utils/personalRecords';
import { sessionRecords, type SessionRecord } from '../../utils/sessionRecords';
import { calculateSessionMetrics } from '../../utils/workoutMetrics';
import { Text } from '../../components/ui/Text';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; workout: WorkoutDetail | null; records: ReadonlyMap<string, SessionRecord[]> };

/** Detalle de una sesión finalizada: cada ejercicio con sus series y métricas. */
export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  const load = useCallback(async () => {
    try {
      const { workouts } = await getRepositories();
      const userId = requireUserId();
      const workout = await workouts.getWorkoutDetail(id, userId);
      // Récords que batió la sesión: se compara con el historial de cada ejercicio.
      let records: ReadonlyMap<string, SessionRecord[]> = new Map();
      if (workout) {
        try {
          const history = Object.fromEntries(
            await Promise.all(workout.exercises.map(async (g) => [g.exercise.id, await workouts.getRecordSets(g.exercise.id, userId)] as const)),
          );
          records = sessionRecords(history, workout);
        } catch {
          // Sin récords la pantalla igual muestra la sesión.
        }
      }
      setState({ status: 'ready', workout, records });
    } catch (error) {
      setState({ status: 'error', message: toErrorMessage(error) });
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (state.status === 'loading') return <LoadingView />;
  if (state.status === 'error') {
    return (
      <StateView
        icon="alert-circle-outline"
        title="No se pudo cargar la sesión"
        message={state.message}
        actionLabel="Reintentar"
        onAction={() => void load()}
      />
    );
  }
  const { workout, records } = state;
  if (!workout) {
    return <StateView icon="help-circle-outline" title="Esta sesión ya no existe" actionLabel="Volver" onAction={() => router.back()} />;
  }

  const metrics = workout.exercises.map((g) => calculateSessionMetrics(g.sets));
  const totalVolume = metrics.reduce((sum, m) => sum + m.totalVolumeKg, 0);
  const totalSets = metrics.reduce((sum, m) => sum + m.workingSets, 0);
  const date = new Date(workout.startedAt).toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: workout.splitDayName }} />
      <Text style={[styles.date, { color: colors.textMuted }]}>{date}</Text>
      <View style={styles.stats}>
        <Stat
          icon="time-outline"
          label="Duración"
          value={`${workout.finishedAt ? minutesBetween(workout.startedAt, workout.finishedAt) : 0} min`}
        />
        <Stat icon="barbell-outline" label="Volumen" value={formatKg(totalVolume, unit)} />
        <Stat icon="layers-outline" label="Series" value={String(totalSets)} />
      </View>

      {records.size > 0 && (
        <Card highlighted>
          <View style={styles.row}>
            <Ionicons name="trophy" size={18} color={colors.primary} />
            <Text style={[styles.name, { color: colors.text }]}>
              {records.size} {records.size === 1 ? 'ejercicio con récord' : 'ejercicios con récord'}
            </Text>
          </View>
          {workout.exercises.map((group) => {
            const list = records.get(group.exercise.id);
            if (!list) return null;
            return (
              <View key={group.exercise.id} style={styles.recordGroup}>
                <Text style={[styles.recordExercise, { color: colors.text }]} numberOfLines={1}>
                  {group.exercise.name}
                </Text>
                {list.map((r) => (
                  <View key={r.kind} style={styles.recordLine}>
                    <Text style={[styles.caption, { color: colors.textMuted }]}>{RECORD_LABELS[r.kind]}</Text>
                    <Text mono style={[styles.caption, { color: colors.primaryStrong, fontWeight: '700' }]}>
                      {r.kind === 'reps' && r.weightKg === 0 ? `${r.reps} reps` : `${formatWeight(r.weightKg, unit)} ${unit} × ${r.reps}`}
                    </Text>
                  </View>
                ))}
              </View>
            );
          })}
        </Card>
      )}

      {workout.exercises.map((group, i) => {
        const m = metrics[i];
        return (
          <Card
            key={group.exercise.id}
            onPress={() => router.push({ pathname: '/exercise/[id]', params: { id: group.exercise.id } })}
            accessibilityLabel={`${group.exercise.name}. Ver ficha del ejercicio`}
          >
            <View style={styles.row}>
              <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
                {group.exercise.name}
              </Text>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </View>
            <View style={styles.sets}>
              {group.sets.map((s) => (
                <SetPill key={s.id} weightKg={s.weightKg} reps={s.reps} setType={s.setType} done={s.isCompleted} unit={unit} />
              ))}
            </View>
            {m && m.workingSets > 0 && (
              <Text mono style={[styles.caption, { color: colors.textMuted }]}>
                {m.workingSets} {m.workingSets === 1 ? 'serie' : 'series'} · {m.totalReps} reps
                {m.totalVolumeKg > 0 ? ` · ${formatKg(m.totalVolumeKg, unit)}` : ''}
                {m.estimatedOneRepMaxKg !== null ? ` · 1RM est. ${formatWeight(m.estimatedOneRepMaxKg, unit)} ${unit}` : ''}
              </Text>
            )}
          </Card>
        );
      })}

      {workout.notes && (
        <Card>
          <Text style={[styles.name, { color: colors.text }]}>Notas</Text>
          <Text style={[styles.caption, { color: colors.text }]}>{workout.notes}</Text>
        </Card>
      )}
    </ScrollView>
  );
}

function Stat({ icon, label, value }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View
      style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}
      accessible
      accessibilityLabel={`${label}: ${value}`}
    >
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text mono style={[styles.statValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  date: { fontSize: fontSize.sm, fontWeight: '600', textTransform: 'capitalize' },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    minHeight: 44,
    alignItems: 'center',
    gap: 2,
    borderWidth: 1,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  statValue: { fontSize: fontSize.md, fontWeight: '700' },
  statLabel: { fontSize: 11, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontSize: fontSize.md, fontWeight: '700' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  caption: { fontSize: fontSize.sm },
  recordGroup: { gap: 2 },
  recordExercise: { fontSize: fontSize.sm, fontWeight: '700' },
  recordLine: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
});
