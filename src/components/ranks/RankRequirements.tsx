import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import type { MissingForRanks } from '../../hooks/useRanks';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

/** Qué falta completar para poder calcular rangos, con accesos directos. */
export function RankRequirements({ missing }: { missing: MissingForRanks }) {
  const { colors } = useTheme();
  const needsSex = missing === 'sex' || missing === 'both';
  const needsWeight = missing === 'body_weight' || missing === 'both';

  return (
    <Card>
      <View style={[styles.iconTile, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name="shield-outline" size={24} color={colors.primaryStrong} />
      </View>
      <Text style={[styles.title, { color: colors.text }]}>Para calcular tus rangos necesitamos…</Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        El rango compara tu fuerza con la que se espera según tu peso corporal y tu sexo. Solo se usa para eso.
      </Text>
      <View style={styles.actions}>
        {needsSex && <Button title="Indicar mi sexo" icon="person-outline" variant="secondary" onPress={() => router.push('/profile' as Href)} />}
        {needsWeight && (
          <Button title="Registrar mi peso corporal" icon="scale-outline" variant="secondary" onPress={() => router.push('/body-weight')} />
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: fontSize.md, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  iconTile: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  actions: { gap: spacing.sm },
});
