import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import { useProfileStore } from '../../store/useProfileStore';
import type { WeightUnit } from '../../types/types';
import { formatLongDate } from '../../utils/longDate';
import { RECORD_LABELS } from '../../utils/personalRecords';
import type { SessionPr } from '../../utils/sessionPrs';
import type { StreakInfo } from '../../utils/streak';
import { toDisplayWeight } from '../../utils/units';
import type { WorkoutSummary } from '../../utils/workoutSummary';
import { RankBadge } from '../ranks/RankBadge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { StatTile } from '../ui/StatTile';
import { StreakFlame } from '../ui/StreakFlame';
import { Text } from '../ui/Text';

interface WorkoutSummaryModalProps {
  visible: boolean;
  dayName: string;
  summary: WorkoutSummary | null;
  /** Ejercicios que subieron de rango con esta sesión. */
  rankChanges?: readonly RankChangeView[];
  /** Racha de entrenamiento incluyendo esta sesión. */
  streak?: StreakInfo | null;
  /** Récords personales batidos en esta sesión. */
  records?: readonly SessionPr[];
  /** Si se pasa, aparece "Ver en historial". */
  onViewHistory?: () => void;
  onClose: () => void;
}

export interface RankChangeView {
  exerciseName: string;
  /** null: primer rango del ejercicio. */
  fromTierIndex: number | null;
  toTierIndex: number;
}

/** Volumen para el tile: sin unidad (va aparte) y con separador de miles es-AR. */
function formatVolume(kg: number, unit: WeightUnit): string {
  return toDisplayWeight(kg, unit).toLocaleString('es-AR', { maximumFractionDigits: 1 });
}

/** Sesión completada (summary-screen de v0): hero, racha, tiles, récords y botones. */
export function WorkoutSummaryModal({
  visible,
  dayName,
  summary,
  rankChanges = [],
  streak = null,
  records = [],
  onViewHistory,
  onClose,
}: WorkoutSummaryModalProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  // La fecha es la del momento en que se monta el resumen (recién terminada la sesión).
  const [today] = useState(() => formatLongDate(new Date()));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.hero}>
            <View style={[styles.iconGlow, { backgroundColor: colors.successMuted }]}>
              <View style={[styles.icon, { backgroundColor: colors.success }]}>
                <Ionicons name="checkmark-circle" size={40} color={colors.background} />
              </View>
            </View>
            <Text style={[styles.title, { color: colors.text }]}>¡Sesión completada!</Text>
            <Text style={[styles.subtitle, { color: colors.textMuted }]}>{dayName ? `${dayName} · ${today}` : today}</Text>
          </View>

          {streak && streak.currentDays > 0 && (
            <Card
              style={styles.streak}
              accessibilityLabel={`Racha actual: ${streak.currentDays} ${streak.currentDays === 1 ? 'día' : 'días'}`}
            >
              <StreakFlame days={streak.currentDays} />
              <View style={styles.flex}>
                <Text style={[styles.panelTitle, { color: colors.text }]}>
                  ¡Racha: {streak.currentDays} {streak.currentDays === 1 ? 'día' : 'días'}!
                </Text>
                <Text style={[styles.caption, { color: colors.textMuted }]}>
                  {streak.currentDays >= streak.bestDays && streak.currentDays > 1
                    ? 'Es tu mejor racha hasta ahora.'
                    : `Tu mejor racha: ${streak.bestDays} ${streak.bestDays === 1 ? 'día' : 'días'}.`}
                </Text>
              </View>
            </Card>
          )}

          {summary && (
            <>
              <View style={styles.stats}>
                <StatTile label="Duración" value={String(summary.durationMinutes)} unit="min" icon="time-outline" />
                <StatTile label="Volumen" value={formatVolume(summary.totalVolumeKg, unit)} unit={unit} icon="barbell-outline" />
                <StatTile label="Series" value={String(summary.completedSets)} icon="layers-outline" />
              </View>
              {/* Dato propio de la app que v0 no muestra. */}
              <Text style={[styles.exerciseCount, { color: colors.textMuted }]}>
                {summary.exerciseCount} {summary.exerciseCount === 1 ? 'ejercicio' : 'ejercicios'}
              </Text>
            </>
          )}

          <Card style={styles.panel}>
            <View style={styles.panelHeader}>
              <Ionicons name="trophy-outline" size={16} color={colors.success} />
              <Text style={[styles.panelHeading, { color: colors.text }]}>Récords personales</Text>
            </View>
            {records.length > 0 ? (
              <View style={styles.prList}>
                {records.map((record) => (
                  <View key={record.exerciseName} style={[styles.prRow, { backgroundColor: colors.successMuted }]}>
                    <View style={styles.flex}>
                      <Text style={[styles.prName, { color: colors.text }]} numberOfLines={1}>
                        {record.exerciseName}
                      </Text>
                      <Text style={[styles.prKinds, { color: colors.textMuted }]} numberOfLines={1}>
                        {record.kinds.map((kind) => RECORD_LABELS[kind]).join(' · ')}
                      </Text>
                    </View>
                    <Text style={[styles.prBadge, { color: colors.success }]}>¡Nuevo PR!</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[styles.caption, { color: colors.textMuted }]}>
                Esta vez no hubo PRs. ¡La constancia es lo que suma!
              </Text>
            )}
          </Card>

          {rankChanges.length > 0 && (
            <Card style={styles.panel}>
              <View style={styles.panelHeader}>
                <Ionicons name="ribbon-outline" size={16} color={colors.primary} />
                <Text style={[styles.panelHeading, { color: colors.text }]}>
                  {rankChanges.some((c) => c.fromTierIndex !== null) ? 'Subiste de rango' : 'Tus primeros rangos'}
                </Text>
              </View>
              {rankChanges.slice(0, 5).map((change) => (
                <View key={change.exerciseName} style={styles.rankRow}>
                  <Text style={[styles.prName, styles.flex, { color: colors.text }]} numberOfLines={1}>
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
            </Card>
          )}
        </ScrollView>

        <View style={styles.actions}>
          <Button title="Listo" size="lg" fullWidth onPress={onClose} />
          {onViewHistory && <Button title="Ver en historial" variant="secondary" size="lg" fullWidth onPress={onViewHistory} />}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: spacing.xl, paddingBottom: spacing.lg, gap: spacing.md },
  flex: { flex: 1 },
  hero: { alignItems: 'center', marginBottom: spacing.md },
  iconGlow: { width: 112, height: 112, borderRadius: 56, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center' },
  title: { marginTop: 20, fontSize: 30, lineHeight: 36, fontWeight: '900', letterSpacing: -0.5, textAlign: 'center' },
  subtitle: { marginTop: 4, fontSize: fontSize.sm, textAlign: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  panelTitle: { fontSize: fontSize.lg, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  stats: { flexDirection: 'row', gap: spacing.sm },
  exerciseCount: { textAlign: 'center', fontSize: 12, marginTop: -4 },
  panel: { gap: spacing.sm },
  panelHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  panelHeading: { fontSize: fontSize.sm, fontWeight: '600' },
  prList: { gap: 6 },
  prRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: 8, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  prName: { fontSize: fontSize.sm, fontWeight: '600' },
  prKinds: { fontSize: 11 },
  prBadge: { fontSize: fontSize.xs, fontWeight: '700' },
  rankRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  actions: { gap: spacing.sm, paddingHorizontal: 20, paddingTop: spacing.sm, paddingBottom: spacing.xl },
});
