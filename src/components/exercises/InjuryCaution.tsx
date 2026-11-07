import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { injuryCautions } from '../../data/trainingConstraints';
import { useProfileStore } from '../../store/useProfileStore';
import { fontSize, spacing, useTheme } from '../../theme/theme';
import type { UUID } from '../../types/types';
import { INJURY_LABELS } from '../../utils/labels';
import { Text } from '../ui/Text';

/** "Cuidado: rodilla" si el ejercicio compromete alguna lesión que el usuario indicó. Si no, nada. */
export function InjuryCaution({ exerciseId }: { exerciseId: UUID }) {
  const { colors } = useTheme();
  const injuries = useProfileStore((s) => s.profile.injuries);
  const cautions = injuryCautions(exerciseId, injuries);
  if (cautions.length === 0) return null;

  const text = `Cuidado: ${cautions.map((i) => INJURY_LABELS[i].toLowerCase()).join(', ')}`;
  return (
    <View style={styles.row} accessible accessibilityLabel={`${text}. Indicaste una molestia que este ejercicio puede exigir.`}>
      <Ionicons name="warning-outline" size={14} color={colors.danger} />
      <Text style={[styles.text, { color: colors.danger }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  text: { fontSize: fontSize.xs, fontWeight: '700' },
});
