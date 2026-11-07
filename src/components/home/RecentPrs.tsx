import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { WeightUnit } from '../../types/types';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { formatShortDate, formatWeight } from '../../utils/format';
import type { RecentPr } from '../../utils/recentPrs';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

/** Últimos PRs (sacados del historial cargado) con enlace a Rangos. Sin PRs, estado vacío. */
export function RecentPrs({ prs, weightUnit }: { prs: readonly RecentPr[]; weightUnit: WeightUnit }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>Últimos PRs</Text>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Ver rangos"
          hitSlop={8}
          onPress={() => router.push('/ranks')}
          style={styles.link}
        >
          <Text style={[styles.linkText, { color: colors.primary }]}>Ver rangos</Text>
        </Pressable>
      </View>
      <Card style={styles.card}>
        {prs.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="trophy-outline" size={24} color={colors.textMuted} />
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>
              Todavía no hay PRs. Superá tu mejor marca de un ejercicio y aparece acá.
            </Text>
          </View>
        ) : (
          prs.map((pr, i) => {
            const value =
              pr.weightKg > 0 ? `${formatWeight(pr.weightKg, weightUnit)} ${weightUnit} × ${pr.reps}` : `${pr.reps} reps`;
            const delta =
              pr.deltaKg !== null
                ? `+${formatWeight(pr.deltaKg, weightUnit)} ${weightUnit}`
                : pr.deltaReps !== null
                  ? `+${pr.deltaReps} ${pr.deltaReps === 1 ? 'rep' : 'reps'}`
                  : null;
            return (
              <View
                key={`${pr.exerciseId}-${pr.startedAt}`}
                accessible
                accessibilityLabel={`${pr.exerciseName}, ${formatShortDate(pr.startedAt)}, ${value}${delta ? `, mejora ${delta}` : ''}`}
                style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
              >
                <View style={[styles.iconBox, { backgroundColor: colors.successMuted }]}>
                  <Ionicons name="trophy" size={20} color={colors.success} />
                </View>
                <View style={styles.flex}>
                  <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
                    {pr.exerciseName}
                  </Text>
                  <Text style={[styles.date, { color: colors.textMuted }]}>{formatShortDate(pr.startedAt)}</Text>
                </View>
                <View style={styles.right}>
                  <Text mono style={[styles.value, { color: colors.text }]}>
                    {value}
                  </Text>
                  {delta && (
                    <View style={styles.deltaRow}>
                      <Ionicons name="trending-up" size={12} color={colors.success} />
                      <Text mono style={[styles.delta, { color: colors.success }]}>
                        {delta}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            );
          })
        )}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionTitle: { fontSize: fontSize.md, fontWeight: '700' },
  link: { minHeight: 44, justifyContent: 'center', paddingLeft: spacing.md },
  linkText: { fontSize: fontSize.sm, fontWeight: '600' },
  card: { padding: 0, overflow: 'hidden' },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 15, fontWeight: '600' },
  date: { fontSize: fontSize.xs },
  right: { alignItems: 'flex-end' },
  value: { fontSize: fontSize.sm, fontWeight: '700' },
  deltaRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  delta: { fontSize: fontSize.xs, fontWeight: '600' },
  empty: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
  emptyText: { fontSize: fontSize.sm, textAlign: 'center' },
});
