import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useHistoryStore } from '../../store/useHistoryStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { addDays, toLocalDate } from '../../utils/dates';
import { formatTimeLeftToday } from '../../utils/dayCountdown';
import { computeStreak } from '../../utils/streak';
import { Text } from '../ui/Text';

const WEEK_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

/**
 * Racha para la pantalla Inicio: llama, días de racha, récord, franja semanal L-D y aviso de
 * estado (en riesgo / asegurada). Sin racha no muestra nada.
 */
export function StreakPill() {
  const { colors } = useTheme();
  const trainingDays = useHistoryStore((s) => s.trainingDays);
  const today = toLocalDate();
  const streak = computeStreak(trainingDays, today);
  if (streak.currentDays === 0) return null;

  const atRisk = streak.status === 'at_risk';
  const secured = streak.status === 'trained_today';
  const days = `${streak.currentDays} ${streak.currentDays === 1 ? 'día' : 'días'} de racha`;

  const mondayOffset = (new Date().getDay() + 6) % 7;
  const monday = addDays(today, -mondayOffset);
  const trained = new Set(trainingDays);
  const week = WEEK_LETTERS.map((letter, i) => {
    const date = addDays(monday, i);
    return { letter, done: trained.has(date), isToday: date === today };
  });

  const accent = atRisk ? colors.danger : colors.primary;
  const accentBg = atRisk ? colors.dangerMuted : colors.primaryMuted;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${days}${atRisk ? `, en riesgo: te quedan ${formatTimeLeftToday()} para entrenar` : ''}. Ver historial`}
      onPress={() => router.push('/history')}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: atRisk ? colors.danger : colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.header}>
        <View>
          <View style={[styles.flameBox, { backgroundColor: accentBg }]}>
            <Ionicons name="flame" size={30} color={accent} />
          </View>
          <View style={[styles.badge, { backgroundColor: colors.text, borderColor: colors.surface }]}>
            <Text mono style={[styles.badgeText, { color: colors.background }]}>
              {streak.currentDays}
            </Text>
          </View>
        </View>
        <View style={styles.flex}>
          <Text style={[styles.overline, { color: colors.textMuted }]}>Racha actual</Text>
          <Text mono style={[styles.days, { color: colors.text }]}>
            {days}
          </Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Récord: {streak.bestDays} {streak.bestDays === 1 ? 'día' : 'días'}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </View>

      <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {week.map((d, i) => (
          <View key={i} style={styles.weekItem}>
            <Text style={[styles.weekLetter, { color: d.isToday ? colors.text : colors.textMuted }]}>{d.letter}</Text>
            <View
              style={[
                styles.dot,
                d.done
                  ? { backgroundColor: colors.primary }
                  : d.isToday
                    ? { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.primary }
                    : { backgroundColor: colors.surfaceMuted },
              ]}
            >
              {d.done && <Ionicons name="checkmark" size={16} color={colors.primaryText} />}
            </View>
          </View>
        ))}
      </View>

      {(atRisk || secured) && (
        <View
          accessibilityRole="alert"
          style={[
            styles.banner,
            {
              backgroundColor: atRisk ? colors.dangerMuted : colors.successMuted,
              borderTopColor: atRisk ? colors.danger : colors.success,
            },
          ]}
        >
          <Ionicons
            name={atRisk ? 'warning-outline' : 'checkmark-circle'}
            size={18}
            color={atRisk ? colors.danger : colors.success}
          />
          <Text style={[styles.bannerText, { color: atRisk ? colors.danger : colors.success }]}>
            {atRisk ? (
              <>
                <Text style={styles.bannerStrong}>Racha en riesgo.</Text> Todavía no entrenaste hoy: te quedan{' '}
                {formatTimeLeftToday()} para entrenar.
              </>
            ) : (
              `¡Racha asegurada por hoy! Mañana vas por el día ${streak.currentDays + 1}.`
            )}
          </Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, overflow: 'hidden' },
  pressed: { opacity: 0.9 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg },
  flameBox: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 11, fontWeight: '700' },
  overline: { fontSize: fontSize.xs, fontWeight: '500' },
  days: { fontSize: fontSize.xl, fontWeight: '700' },
  caption: { fontSize: fontSize.xs },
  week: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  weekItem: { flex: 1, alignItems: 'center', gap: 6 },
  weekLetter: { fontSize: 11, fontWeight: '600' },
  dot: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  bannerText: { flex: 1, fontSize: 13, fontWeight: '500', lineHeight: 18 },
  bannerStrong: { fontWeight: '700' },
});
