import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { RoutineExerciseWithExercise } from '../../types/types';
import { MUSCLE_GROUP_LABELS } from '../../utils/labels';
import { estimateSessionMinutes, muscleDistribution } from '../../utils/sessionPreview';
import { supersetLabel } from '../../utils/supersets';
import { exercisesToWarmUp, WARMUP_MINUTES_PER_SET } from '../../utils/warmup';
import { Text } from '../ui/Text';

/** Series de aproximación por ejercicio que se calienta (ver buildWarmupSets). */
const WARMUP_SETS_PER_EXERCISE = 2;

interface SessionPreviewProps {
  exercises: readonly RoutineExerciseWithExercise[];
  warmup: boolean;
  onWarmupChange: (enabled: boolean) => void;
}

/** Vista previa del día: ejercicios, duración estimada, músculos que trabaja y calentamiento. */
export function SessionPreview({ exercises, warmup, onWarmupChange }: SessionPreviewProps) {
  const { colors } = useTheme();
  const [showMuscles, setShowMuscles] = useState(false);

  // Sin las sugerencias de peso todavía, se asume que todo lo que no es peso corporal lleva peso.
  const warmedUp = exercisesToWarmUp(
    exercises.map((e) => ({ exercise: e.exercise, workingWeightKg: e.exercise.equipment === 'bodyweight' ? 0 : 1 })),
  );
  const warmupMinutes = warmedUp.length * WARMUP_SETS_PER_EXERCISE * WARMUP_MINUTES_PER_SET;
  const minutes = estimateSessionMinutes(exercises, warmup ? warmupMinutes : 0);
  const totalSets = exercises.reduce((sum, e) => sum + e.targetSets, 0);
  const distribution = muscleDistribution(exercises);
  const maxSets = distribution[0]?.sets ?? 1;

  return (
    <View style={styles.container}>
      <View style={styles.summary}>
        <Summary icon="time-outline" label={`~${minutes} min`} />
        <Summary icon="barbell-outline" label={`${exercises.length} ejercicios`} />
        <Summary icon="layers-outline" label={`${totalSets} series`} />
      </View>

      <View style={styles.exerciseList}>
        {exercises.map((re, index) => {
          const group = re.supersetGroup;
          const startsGroup = group !== null && (index === 0 || exercises[index - 1]?.supersetGroup !== group);
          return (
            <View key={re.id}>
              {startsGroup && (
                <Text style={[styles.superset, { color: colors.primary }]}>Superserie {supersetLabel(group)}</Text>
              )}
              <View style={[styles.row, group !== null && [styles.inSuperset, { borderLeftColor: colors.primary }]]}>
                <Text style={[styles.exerciseName, { color: colors.text }]} numberOfLines={1}>
                  {re.exercise.name}
                </Text>
                <Text mono style={[styles.caption, { color: colors.textMuted }]}>
                  {re.targetSets} × {re.repRangeMin}-{re.repRangeMax}
                </Text>
              </View>
            </View>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showMuscles }}
        onPress={() => setShowMuscles(!showMuscles)}
        style={styles.toggleRow}
      >
        <Text style={[styles.link, { color: colors.primary }]}>Distribución muscular</Text>
        <Ionicons name={showMuscles ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
      </Pressable>
      {showMuscles && (
        <View style={styles.muscles}>
          {distribution.map(({ muscle, sets }) => (
            <View
              key={muscle}
              style={styles.muscleRow}
              accessible
              accessibilityLabel={`${MUSCLE_GROUP_LABELS[muscle]}: ${sets} series`}
            >
              <Text style={[styles.muscleName, { color: colors.text }]}>{MUSCLE_GROUP_LABELS[muscle]}</Text>
              <View style={[styles.barTrack, { backgroundColor: colors.surfaceMuted }]}>
                <View style={[styles.bar, { backgroundColor: colors.primary, width: `${(sets / maxSets) * 100}%` }]} />
              </View>
              <Text mono style={[styles.caption, styles.muscleSets, { color: colors.textMuted }]}>
                {sets.toLocaleString('es-AR')}
              </Text>
            </View>
          ))}
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Series por músculo: cuenta 1 como músculo principal y ½ como secundario.
          </Text>
        </View>
      )}

      {warmedUp.length > 0 && (
        <View style={styles.toggleRow}>
          <View style={styles.flex}>
            <Text style={[styles.label, { color: colors.text }]}>Calentar (+{warmupMinutes} min)</Text>
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              Agrega 2 series livianas antes del primer ejercicio de cada músculo.
            </Text>
          </View>
          <Switch
            value={warmup}
            onValueChange={onWarmupChange}
            accessibilityLabel="Agregar series de calentamiento"
            trackColor={{ true: colors.primary, false: colors.border }}
          />
        </View>
      )}
    </View>
  );
}

function Summary({ icon, label }: { icon: 'time-outline' | 'barbell-outline' | 'layers-outline'; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.summaryItem, { backgroundColor: colors.surfaceMuted }]}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <Text mono style={[styles.summaryText, { color: colors.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  flex: { flex: 1 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  summaryItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  summaryText: { fontSize: fontSize.xs, fontWeight: '600' },
  exerciseList: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  inSuperset: { borderLeftWidth: 3, paddingLeft: spacing.sm },
  superset: { fontSize: fontSize.xs, fontWeight: '800', textTransform: 'uppercase', marginTop: spacing.xs },
  exerciseName: { flex: 1, fontSize: fontSize.md },
  caption: { fontSize: fontSize.sm },
  label: { fontSize: fontSize.md, fontWeight: '600' },
  link: { fontSize: fontSize.sm, fontWeight: '700' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  muscles: { gap: spacing.xs },
  muscleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  muscleName: { width: 110, fontSize: fontSize.sm },
  barTrack: { flex: 1, height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 8, borderRadius: radius.pill },
  muscleSets: { width: 32, textAlign: 'right' },
});
