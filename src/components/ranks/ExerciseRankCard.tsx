import { StyleSheet, View } from 'react-native';

import { getStartingLoadCoefficient } from '../../data/startingLoadCoefficients';
import { useRankContext } from '../../hooks/useRanks';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { Exercise } from '../../types/types';
import { formatWeight } from '../../utils/format';
import { computeRank, RANK_TIERS, rankIncrementKg, type BestLift } from '../../utils/rankings';
import { Card } from '../ui/Card';
import { RankBadge } from './RankBadge';
import { RankRequirements } from './RankRequirements';
import { Text } from '../ui/Text';

interface ExerciseRankCardProps {
  exercise: Exercise;
  /** Tu mejor levantamiento de este ejercicio (null si todavía no hay). */
  best: BestLift | null;
}

/** Tu rango en un ejercicio: dónde estás, cuánto falta y una serie concreta para subir. */
export function ExerciseRankCard({ exercise, best }: ExerciseRankCardProps) {
  const { colors } = useTheme();
  const { sex, bodyWeightKg, unit, missing } = useRankContext();

  if (getStartingLoadCoefficient(exercise.id) === null) {
    return (
      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Rango</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>
          Este ejercicio no tiene rangos: los de peso corporal y los que creaste vos no se pueden comparar.
        </Text>
      </Card>
    );
  }
  if (missing || sex === null || bodyWeightKg === null) return <RankRequirements missing={missing ?? 'both'} />;
  if (!best) {
    return (
      <Card>
        <Text style={[styles.title, { color: colors.text }]}>Rango</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>Completá una serie con peso en este ejercicio para conocer tu rango.</Text>
      </Card>
    );
  }

  const rank = computeRank({ exerciseId: exercise.id, best, bodyWeightKg, sex, incrementKg: rankIncrementKg(exercise.equipment, unit) });
  if (!rank) return null;
  const next = rank.next;
  const show = (kg: number) => `${formatWeight(kg, unit)} ${unit}`;

  return (
    <Card>
      <Text style={[styles.title, { color: colors.text }]}>Tu rango</Text>
      <View style={styles.hero}>
        <RankBadge tierIndex={rank.tierIndex} size="lg" showLabel={false} />
        <Text style={[styles.tierName, { color: colors.text }]}>{RANK_TIERS[rank.tierIndex]?.label}</Text>
        <Text style={[styles.caption, styles.center, { color: colors.textMuted }]}>
          1RM estimado{' '}
          <Text mono style={[styles.caption, styles.bold, { color: colors.text }]}>
            {show(rank.oneRepMaxKg)}
          </Text>{' '}
          ·{' '}
          <Text mono style={[styles.caption, { color: colors.textMuted }]}>
            {rank.bodyWeightRatio.toLocaleString('es-AR', { maximumFractionDigits: 2 })}×
          </Text>{' '}
          tu peso corporal
        </Text>
      </View>

      {next ? (
        <>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, { color: colors.text }]}>Progreso a {RANK_TIERS[next.tierIndex]?.label}</Text>
            <Text mono style={[styles.progressLabel, { color: colors.textMuted }]}>
              {Math.round(rank.progress * 100)}%
            </Text>
          </View>
          <View
            style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={`Avance hacia ${RANK_TIERS[next.tierIndex]?.label}`}
            accessibilityValue={{ min: 0, max: 100, now: Math.round(rank.progress * 100) }}
          >
            <View style={[styles.bar, { backgroundColor: RANK_TIERS[rank.tierIndex]?.color, width: `${Math.round(rank.progress * 100)}%` }]} />
          </View>
          <View style={[styles.target, { backgroundColor: colors.surfaceMuted }]}>
            <Text style={[styles.caption, { color: colors.text }]}>
              <Text style={styles.bold}>Para llegar a {RANK_TIERS[next.tierIndex]?.label}: </Text>
              <Text mono style={[styles.caption, styles.bold, { color: colors.text }]}>
                {show(next.targetSet.weightKg)} × {next.targetSet.reps}
              </Text>
              {next.targetSet.reps > 1 ? ` (1RM de ${show(next.requiredOneRepMaxKg)})` : ''}.
            </Text>
          </View>
        </>
      ) : (
        <View style={[styles.target, { backgroundColor: colors.successMuted }]}>
          <Text style={[styles.caption, { color: colors.success }]}>Llegaste al rango máximo en este ejercicio.</Text>
        </View>
      )}
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Es una estimación según tu peso corporal y tu sexo; no te compara con otras personas.
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.md, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  bold: { fontWeight: '700' },
  tierName: { fontSize: 24, fontWeight: '900' },
  center: { textAlign: 'center' },
  hero: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: fontSize.xs, fontWeight: '600' },
  target: { borderRadius: radius.md, padding: spacing.md },
  track: { height: 10, borderRadius: radius.pill, overflow: 'hidden' },
  bar: { height: 10, borderRadius: radius.pill },
});
