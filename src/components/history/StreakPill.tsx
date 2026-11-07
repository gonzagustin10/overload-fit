import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { useHistoryStore } from '../../store/useHistoryStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { toLocalDate } from '../../utils/dates';
import { computeStreak } from '../../utils/streak';
import { Text } from '../ui/Text';

/** Racha resumida para la pantalla Entrenar; en riesgo se destaca en rojo. Sin racha no muestra nada. */
export function StreakPill() {
  const { colors } = useTheme();
  const trainingDays = useHistoryStore((s) => s.trainingDays);
  const streak = computeStreak(trainingDays, toLocalDate());
  if (streak.currentDays === 0) return null;

  const atRisk = streak.status === 'at_risk';
  const days = `${streak.currentDays} ${streak.currentDays === 1 ? 'día' : 'días'} de racha`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${days}${atRisk ? ', en riesgo: entrená hoy' : ''}. Ver historial`}
      onPress={() => router.push('/history')}
      style={[styles.pill, { backgroundColor: atRisk ? colors.danger : colors.surface, borderColor: colors.border }]}
    >
      <Ionicons name="flame" size={18} color={atRisk ? colors.dangerText : '#F08A24'} />
      <Text style={[styles.text, { color: atRisk ? colors.dangerText : colors.text }]}>
        {days}
        {atRisk ? ' · ¡entrená hoy para no perderla!' : ''}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  text: { fontSize: fontSize.sm, fontWeight: '700' },
});
