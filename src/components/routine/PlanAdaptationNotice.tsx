import { StyleSheet, View } from 'react-native';

import { fontSize, spacing, useTheme } from '../../theme/theme';
import type { PlanAdaptation } from '../../utils/planBuilder';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

/** Qué cambió al adaptar el plan a tu equipamiento. No muestra nada si no hubo cambios. */
export function PlanAdaptationNotice({ adaptations }: { adaptations: readonly PlanAdaptation[] }) {
  const { colors } = useTheme();
  if (adaptations.length === 0) return null;

  return (
    <Card>
      <Text style={[styles.title, { color: colors.text }]}>Adaptamos el plan a tu equipamiento</Text>
      {adaptations.map((a, i) => (
        <View key={`${a.dayName}-${a.from}-${i}`} accessible accessibilityLabel={`${a.dayName}: ${a.from}, ${a.to ? `reemplazado por ${a.to}` : 'quitado'}`}>
          <Text style={[styles.caption, { color: colors.text }]}>
            <Text style={styles.bold}>{a.dayName}: </Text>
            {a.from} → {a.to ?? 'quitado (sin alternativa)'}
          </Text>
        </View>
      ))}
      <Text style={[styles.caption, { color: colors.textMuted }]}>Podés cambiar cualquiera desde la lista de ejercicios.</Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.md, fontWeight: '700', marginBottom: spacing.xs },
  caption: { fontSize: fontSize.sm },
  bold: { fontWeight: '700' },
});
