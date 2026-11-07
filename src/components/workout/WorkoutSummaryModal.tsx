import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { useProfileStore } from '../../store/useProfileStore';
import { formatKg } from '../../utils/format';
import type { WorkoutSummary } from '../../utils/workoutSummary';
import { RankBadge } from '../ranks/RankBadge';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

interface WorkoutSummaryModalProps {
  visible: boolean;
  dayName: string;
  summary: WorkoutSummary | null;
  /** Ejercicios que subieron de rango con esta sesión. */
  rankChanges?: readonly RankChangeView[];
  onClose: () => void;
}

export interface RankChangeView {
  exerciseName: string;
  /** null: primer rango del ejercicio. */
  fromTierIndex: number | null;
  toTierIndex: number;
}

/** Resumen al finalizar la sesión. */
export function WorkoutSummaryModal({ visible, dayName, summary, rankChanges = [], onClose }: WorkoutSummaryModalProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.hero}>
          <View style={[styles.iconGlow, { backgroundColor: colors.successMuted }]}>
            <View style={[styles.icon, { backgroundColor: colors.success }]}>
              <Ionicons name="checkmark-circle" size={44} color={colors.background} />
            </View>
          </View>
          <Text style={[styles.title, { color: colors.text }]}>¡Entrenamiento completado!</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>{dayName}</Text>
        </View>

        {summary && (
          <View style={styles.stats}>
            <Stat icon="barbell-outline" label="Volumen total" value={formatKg(summary.totalVolumeKg, unit)} />
            <Stat icon="time-outline" label="Duración" value={`${summary.durationMinutes} min`} />
            <Stat icon="layers-outline" label="Series completadas" value={String(summary.completedSets)} />
            <Stat icon="list-outline" label="Ejercicios" value={String(summary.exerciseCount)} />
          </View>
        )}

        {rankChanges.length > 0 && (
          <View style={[styles.ranks, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.rankTitle, { color: colors.text }]}>
              {rankChanges.some((c) => c.fromTierIndex !== null) ? 'Subiste de rango' : 'Tus primeros rangos'}
            </Text>
            {rankChanges.slice(0, 5).map((change) => (
              <View key={change.exerciseName} style={styles.rankRow}>
                <Text style={[styles.rankExercise, { color: colors.text }]} numberOfLines={1}>
                  {change.exerciseName}
                </Text>
                {change.fromTierIndex !== null && (
                  <>
                    <RankBadge tierIndex={change.fromTierIndex} />
                    <Ionicons name="arrow-forward" size={14} color={colors.textMuted} />
                  </>
                )}
                <RankBadge tierIndex={change.toTierIndex} />
              </View>
            ))}
          </View>
        )}

        <Button title="Volver al inicio" size="lg" fullWidth onPress={onClose} />
      </SafeAreaView>
    </Modal>
  );
}

function Stat({ icon, label, value }: { icon: ComponentProps<typeof Ionicons>['name']; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Ionicons name={icon} size={16} color={colors.primary} />
      <Text mono style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ranks: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  rankTitle: { fontSize: fontSize.md, fontWeight: '800' },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rankExercise: { flex: 1, fontSize: fontSize.sm, fontWeight: '600' },
  container: { flex: 1, padding: spacing.xl, justifyContent: 'space-between' },
  hero: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xl },
  iconGlow: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: fontSize.xxl, fontWeight: '900', letterSpacing: -0.5, textAlign: 'center' },
  subtitle: { fontSize: fontSize.md },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: {
    flexBasis: '47%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
  statValue: { fontSize: fontSize.xl, fontWeight: '700' },
  statLabel: { fontSize: fontSize.sm },
});
