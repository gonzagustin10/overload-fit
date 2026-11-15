import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Card } from '../../components/ui/Card';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { SectionTitle } from '../../components/ui/SectionTitle';
import { LoadingView, StateView } from '../../components/ui/StateView';
import { StatTile } from '../../components/ui/StatTile';
import { StreakFlame } from '../../components/ui/StreakFlame';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { SetPill } from '../../components/workout/SetPill';
import { getRepositories } from '../../db/repositories';
import { requireUserId } from '../../store/useAuthStore';
import { useHistoryStore } from '../../store/useHistoryStore';
import { useProfileStore } from '../../store/useProfileStore';
import { toErrorMessage } from '../../store/storeUtils';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { LocalDateString, WorkoutDetail } from '../../types/types';
import { toLocalDate } from '../../utils/dates';
import { formatDuration, formatKg, formatWeight } from '../../utils/format';
import { describeGrip, groupByGrip } from '../../utils/grip';
import { RECORD_LABELS } from '../../utils/personalRecords';
import { sessionRecords, type SessionRecord } from '../../utils/sessionRecords';
import { computeStreak, type StreakInfo } from '../../utils/streak';
import { toDisplayWeight } from '../../utils/units';
import { calculateSessionMetrics } from '../../utils/workoutMetrics';

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; workout: WorkoutDetail | null; records: ReadonlyMap<string, SessionRecord[]>; streak: StreakInfo | null };

/** Cabecera + estado a pantalla completa (cargando, error, no existe). */
function StateScreen({ children }: { children: ReactNode }) {
  return (
    <View style={styles.flex}>
      <ScreenHeader title="Detalle de sesión" large={false} back />
      {children}
    </View>
  );
}

/** Detalle de una sesión finalizada, con el diseño de la pantalla "Sesión completada" de v0. */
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
      let streak: StreakInfo | null = null;
      if (workout) {
        try {
          const history = Object.fromEntries(
            await Promise.all(workout.exercises.map(async (g) => [g.exercise.id, await workouts.getRecordSets(g.exercise.id, userId)] as const)),
          );
          records = sessionRecords(history, workout);
        } catch {
          // Sin récords la pantalla igual muestra la sesión.
        }
        try {
          // Racha tal como estaba ese día: solo cuentan los días entrenados hasta la sesión.
          const day = toLocalDate(new Date(workout.startedAt));
          if (useHistoryStore.getState().trainingDays.length === 0) await useHistoryStore.getState().refresh();
          const days: LocalDateString[] = [...useHistoryStore.getState().trainingDays, day];
          streak = computeStreak(days, day);
        } catch {
          // Sin racha se omite ese bloque.
        }
      }
      setState({ status: 'ready', workout, records, streak });
    } catch (error) {
      setState({ status: 'error', message: toErrorMessage(error) });
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (state.status === 'loading') {
    return (
      <StateScreen>
        <LoadingView />
      </StateScreen>
    );
  }
  if (state.status === 'error') {
    return (
      <StateScreen>
        <StateView
          icon="alert-circle-outline"
          title="No se pudo cargar la sesión"
          message={state.message}
          actionLabel="Reintentar"
          onAction={() => void load()}
        />
      </StateScreen>
    );
  }
  const { workout, records, streak } = state;
  if (!workout) {
    return (
      <StateScreen>
        <StateView icon="help-circle-outline" title="Esta sesión ya no existe" actionLabel="Volver" onAction={() => router.back()} />
      </StateScreen>
    );
  }

  const metrics = workout.exercises.map((g) => calculateSessionMetrics(g.sets));
  // Agarre(s) con los que se hizo cada ejercicio (puede haber más de uno si se cambió a mitad de sesión).
  const gripLabels = workout.exercises.map((g) =>
    groupByGrip(g.sets)
      .map((sets) => describeGrip(sets[0]))
      .filter((label): label is string => label !== null)
      .join(' / '),
  );
  const totalVolume = metrics.reduce((sum, m) => sum + m.totalVolumeKg, 0);
  const totalSets = metrics.reduce((sum, m) => sum + m.workingSets, 0);
  const seconds = workout.finishedAt ? Math.max(0, (Date.parse(workout.finishedAt) - Date.parse(workout.startedAt)) / 1000) : 0;
  const started = new Date(workout.startedAt);
  const date = started
    .toLocaleDateString('es-AR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      ...(started.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' as const }),
    })
    .replace(',', '');
  const dateLabel = date.charAt(0).toUpperCase() + date.slice(1);
  const recordGroups = workout.exercises.filter((g) => records.has(g.exercise.id));

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <ScreenHeader title="Detalle de sesión" large={false} back />
      <View style={styles.body}>
        <View style={styles.hero}>
          <View>
            <View style={[styles.glow, { backgroundColor: colors.success }]} />
            <View style={[styles.check, { backgroundColor: colors.success }]}>
              <Ionicons name="checkmark-circle-outline" size={40} color={colors.background} />
            </View>
          </View>
          <Text accessibilityRole="header" style={[styles.h1, { color: colors.text }]}>
            ¡Sesión completada!
          </Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>
            {workout.splitDayName} · {dateLabel}
          </Text>
        </View>

        {streak && streak.currentDays > 0 && (
          <Card style={styles.streak}>
            <StreakFlame days={streak.currentDays} />
            <View style={styles.flex}>
              <Text style={[styles.streakTitle, { color: colors.text }]}>
                ¡Racha: {streak.currentDays} {streak.currentDays === 1 ? 'día' : 'días'}!
              </Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                {streak.currentDays >= streak.bestDays
                  ? 'Era tu mejor racha hasta ese momento.'
                  : `Tu mejor racha era de ${streak.bestDays} días.`}
              </Text>
            </View>
          </Card>
        )}

        <View style={styles.tiles}>
          <StatTile label="Duración" value={formatDuration(seconds)} icon="time-outline" />
          <StatTile
            label="Volumen"
            value={toDisplayWeight(totalVolume, unit).toLocaleString('es-AR', { maximumFractionDigits: 0 })}
            unit={unit}
            icon="barbell-outline"
          />
          <StatTile label="Series" value={String(totalSets)} icon="layers-outline" />
        </View>

        <Card style={styles.panel}>
          <View style={styles.prHeader}>
            <Ionicons name="trophy-outline" size={16} color={colors.success} />
            <Text style={[styles.prTitle, { color: colors.text }]}>Récords personales</Text>
          </View>
          {recordGroups.length > 0 ? (
            <View style={styles.prList}>
              {recordGroups.map((group) => (
                <View key={group.exercise.id} style={[styles.prRow, { backgroundColor: colors.successMuted }]}>
                  <View style={styles.prLine}>
                    <Text style={[styles.prName, { color: colors.text }]} numberOfLines={1}>
                      {group.exercise.name}
                    </Text>
                    <Text style={[styles.prNew, { color: colors.success }]}>¡Nuevo PR!</Text>
                  </View>
                  {records.get(group.exercise.id)?.map((r) => (
                    <View key={r.kind} style={styles.prLine}>
                      <Text style={[styles.prDetail, { color: colors.textMuted }]}>{RECORD_LABELS[r.kind]}</Text>
                      <Text mono style={[styles.prDetail, { color: colors.success, fontWeight: '700' }]}>
                        {r.kind === 'reps' && r.weightKg === 0 ? `${r.reps} reps` : `${formatWeight(r.weightKg, unit)} ${unit} × ${r.reps}`}
                      </Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.subtitle, { color: colors.textMuted, marginTop: 4 }]}>
              Esta vez no hubo PRs. ¡La constancia es lo que suma!
            </Text>
          )}
        </Card>

        {/* Secundario (no está en v0, se conserva): el detalle de cada ejercicio y las notas. */}
        <View>
          <SectionTitle>Ejercicios</SectionTitle>
          <View style={styles.exercises}>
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
                  {gripLabels[i] && (
                    <Text style={[styles.caption, { color: colors.primary }]}>Agarre · {gripLabels[i]}</Text>
                  )}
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
          </View>
        </View>

        {workout.notes && (
          <Card>
            <Text style={[styles.name, { color: colors.text }]}>Notas</Text>
            <Text style={[styles.caption, { color: colors.text }]}>{workout.notes}</Text>
          </Card>
        )}

        <View style={styles.actions}>
          <Button title="Listo" size="lg" fullWidth onPress={() => router.back()} />
          <Button title="Ver en historial" variant="secondary" fullWidth onPress={() => router.replace('/history')} style={styles.secondary} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, paddingBottom: spacing.xl },
  /** px-5 de v0. */
  body: { flexGrow: 1, paddingHorizontal: 20, gap: spacing.md },
  hero: { alignItems: 'center', paddingTop: spacing.sm, paddingBottom: spacing.sm },
  glow: { position: 'absolute', top: -8, left: -8, right: -8, bottom: -8, borderRadius: 48, opacity: 0.2 },
  check: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  h1: { marginTop: 20, fontSize: 30, lineHeight: 36, fontWeight: '900', letterSpacing: -0.5, textAlign: 'center' },
  subtitle: { marginTop: 4, fontSize: fontSize.sm },
  streak: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, marginTop: spacing.sm },
  streakTitle: { fontSize: fontSize.lg, fontWeight: '700' },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  panel: { gap: 0 },
  prHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  prTitle: { fontSize: fontSize.sm, fontWeight: '600' },
  prList: { marginTop: spacing.sm, gap: 6 },
  prRow: { borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: 2 },
  prLine: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  prName: { flex: 1, fontSize: fontSize.sm, fontWeight: '600' },
  prNew: { fontSize: fontSize.xs, fontWeight: '700' },
  prDetail: { fontSize: fontSize.xs },
  exercises: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { flex: 1, fontSize: fontSize.md, fontWeight: '700' },
  sets: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  caption: { fontSize: fontSize.sm },
  actions: { marginTop: spacing.lg, gap: spacing.sm },
  secondary: { minHeight: 44 },
});
