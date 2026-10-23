import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { useProfileStore } from '../../store/useProfileStore';
import { formatKg } from '../../utils/format';
import type { WorkoutSummary } from '../../utils/workoutSummary';
import { Button } from '../ui/Button';

interface WorkoutSummaryModalProps {
  visible: boolean;
  dayName: string;
  summary: WorkoutSummary | null;
  onClose: () => void;
}

/** Resumen al finalizar la sesión. */
export function WorkoutSummaryModal({ visible, dayName, summary, onClose }: WorkoutSummaryModalProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.hero}>
          <View style={[styles.icon, { backgroundColor: colors.successMuted }]}>
            <Ionicons name="trophy" size={44} color={colors.success} />
          </View>
          <Text style={[styles.title, { color: colors.text }]}>¡Entrenamiento completado!</Text>
          <Text style={[styles.subtitle, { color: colors.textMuted }]}>{dayName}</Text>
        </View>

        {summary && (
          <View style={styles.stats}>
            <Stat label="Volumen total" value={formatKg(summary.totalVolumeKg, unit)} />
            <Stat label="Duración" value={`${summary.durationMinutes} min`} />
            <Stat label="Series completadas" value={String(summary.completedSets)} />
            <Stat label="Ejercicios" value={String(summary.exerciseCount)} />
          </View>
        )}

        <Button title="Volver al inicio" size="lg" fullWidth onPress={onClose} />
      </SafeAreaView>
    </Modal>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.xl, justifyContent: 'space-between' },
  hero: { alignItems: 'center', gap: spacing.sm, marginTop: spacing.xxl },
  icon: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: fontSize.xxl, fontWeight: '800', textAlign: 'center' },
  subtitle: { fontSize: fontSize.md },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  stat: {
    flexBasis: '47%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.xs,
  },
  statValue: { fontSize: fontSize.xl, fontWeight: '800', fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: fontSize.sm },
});
