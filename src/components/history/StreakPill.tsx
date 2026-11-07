import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { useHistoryStore } from '../../store/useHistoryStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { addDays, toLocalDate } from '../../utils/dates';
import { formatTimeLeftToday } from '../../utils/dayCountdown';
import { computeStreak } from '../../utils/streak';
import { StreakFlame } from '../ui/StreakFlame';
import { Text } from '../ui/Text';

const WEEK_LETTERS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const;

const plural = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`;

/**
 * Tarjeta de racha de Inicio, igual a v0: llama con contador, "Racha: N días", récord, franja
 * semanal L-D y aviso de estado (en riesgo / asegurada). Tocarla abre el Historial.
 */
export function StreakPill() {
  const { colors } = useTheme();
  const trainingDays = useHistoryStore((s) => s.trainingDays);
  const today = toLocalDate();
  const streak = computeStreak(trainingDays, today);

  const atRisk = streak.status === 'at_risk';
  const secured = streak.status === 'trained_today';

  const mondayOffset = (new Date().getDay() + 6) % 7;
  const monday = addDays(today, -mondayOffset);
  const trained = new Set(trainingDays);
  const week = WEEK_LETTERS.map((letter, i) => {
    const date = addDays(monday, i);
    return { letter, done: trained.has(date), isToday: date === today };
  });

  const tone = atRisk ? colors.danger : colors.success;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Racha: ${plural(streak.currentDays)}${atRisk ? `, en riesgo: te quedan ${formatTimeLeftToday()}` : ''}. Ver historial`}
      onPress={() => router.push('/history')}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.header}>
        <StreakFlame days={streak.currentDays} atRisk={atRisk} />
        <View style={styles.flex}>
          <Text style={[styles.overline, { color: colors.textMuted }]}>Racha actual</Text>
          <Text mono style={[styles.days, { color: colors.text }]}>
            Racha: {plural(streak.currentDays)}
          </Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>Récord: {plural(streak.bestDays)}</Text>
        </View>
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
              {d.done && <Ionicons name="checkmark-circle" size={16} color={colors.primaryText} />}
            </View>
          </View>
        ))}
      </View>

      {(atRisk || secured) && (
        <View
          accessibilityRole="alert"
          style={[
            styles.banner,
            { backgroundColor: atRisk ? colors.dangerMuted : colors.successMuted, borderTopColor: tone },
          ]}
        >
          <Ionicons name={atRisk ? 'warning-outline' : 'checkmark-circle'} size={16} color={tone} />
          <Text style={[styles.bannerText, { color: tone }]}>
            {atRisk ? (
              <>
                <Text style={styles.bannerStrong}>Racha en riesgo.</Text> Todavía no entrenaste hoy — te quedan{' '}
                {formatTimeLeftToday()}.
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
  pressed: { opacity: 0.92 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg },
  overline: { fontSize: fontSize.xs, fontWeight: '500' },
  days: { fontSize: 24, lineHeight: 30, fontWeight: '700' },
  caption: { fontSize: fontSize.xs },
  week: { flexDirection: 'row', gap: 6, paddingHorizontal: spacing.lg, paddingBottom: spacing.lg },
  weekItem: { flex: 1, alignItems: 'center', gap: 6 },
  weekLetter: { fontSize: 11, fontWeight: '600' },
  dot: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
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
