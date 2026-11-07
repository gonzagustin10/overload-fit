import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { parseLocalDate } from '../../utils/dates';
import { MAX_REST_DAYS, type StreakInfo } from '../../utils/streak';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

function statusText(streak: StreakInfo): string {
  switch (streak.status) {
    case 'trained_today':
      return 'Ya entrenaste hoy. ¡Bien ahí!';
    case 'resting': {
      const deadline = streak.deadline
        ? parseLocalDate(streak.deadline).toLocaleDateString('es-AR', { weekday: 'long' })
        : '';
      return `Día de descanso. Tenés hasta el ${deadline} para entrenar y sumar.`;
    }
    case 'at_risk':
      return 'Hoy es el último día: entrená para no perder la racha.';
    case 'none':
      return 'Entrená hoy para empezar una racha.';
  }
}

/** Racha actual, mejor racha y reglas. */
export function StreakCard({ streak }: { streak: StreakInfo }) {
  const { colors } = useTheme();
  const [showRules, setShowRules] = useState(false);
  const atRisk = streak.status === 'at_risk';
  const flameColor = streak.currentDays > 0 ? (atRisk ? colors.danger : colors.primary) : colors.textMuted;
  const flameBg = streak.currentDays > 0 ? (atRisk ? colors.dangerMuted : colors.primaryMuted) : colors.surfaceMuted;

  return (
    <Card style={atRisk ? { borderColor: colors.danger } : undefined}>
      <View style={styles.row}>
        <View style={[styles.flameBox, { backgroundColor: flameBg }]}>
          <Ionicons name={streak.currentDays > 0 ? 'flame' : 'flame-outline'} size={32} color={flameColor} />
        </View>
        <View style={styles.flex} accessible accessibilityLabel={`Racha de ${streak.currentDays} días. ${statusText(streak)}`}>
          <Text mono style={[styles.days, { color: colors.text }]}>
            {streak.currentDays} {streak.currentDays === 1 ? 'día' : 'días'} de racha
          </Text>
          <Text style={[styles.caption, { color: atRisk ? colors.danger : colors.textMuted }]}>{statusText(streak)}</Text>
        </View>
      </View>
      <View style={styles.stats}>
        <Stat label="Días entrenados" value={String(streak.trainedDays)} />
        <Stat label="Mejor racha" value={`${streak.bestDays} ${streak.bestDays === 1 ? 'día' : 'días'}`} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showRules }}
        onPress={() => setShowRules(!showRules)}
        style={styles.rulesToggle}
      >
        <Text style={[styles.link, { color: colors.primary }]}>¿Cómo funciona la racha?</Text>
        <Ionicons name={showRules ? 'chevron-up' : 'chevron-down'} size={16} color={colors.primary} />
      </Pressable>
      {showRules && (
        <View style={[styles.rules, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={[styles.caption, { color: colors.text }]}>• Cada entrenamiento que terminás suma el día.</Text>
          <Text style={[styles.caption, { color: colors.text }]}>
            • Podés descansar hasta {MAX_REST_DAYS} días seguidos: también cuentan como días de racha.
          </Text>
          <Text style={[styles.caption, { color: colors.text }]}>
            • Si pasan {MAX_REST_DAYS + 1} días sin entrenar, la racha vuelve a cero.
          </Text>
        </View>
      )}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surfaceMuted }]}>
      <Text mono style={[styles.statValue, { color: colors.text }]}>{value}</Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  flameBox: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  days: { fontSize: fontSize.xl, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, gap: 2, borderRadius: radius.md, padding: spacing.md },
  statValue: { fontSize: fontSize.md, fontWeight: '700' },
  rulesToggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  link: { fontSize: fontSize.sm, fontWeight: '700' },
  rules: { borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
});
