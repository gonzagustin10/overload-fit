import { ScrollView, StyleSheet, View } from 'react-native';

import { spacing, useTheme } from '../../theme/theme';
import type { GripSelection } from '../../types/types';
import { describeGrip, sameGrip } from '../../utils/grip';
import type { GripFilter } from '../../utils/gripFilter';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

interface GripFilterBarProps {
  /** Agarres con los que se hizo el ejercicio. La barra solo tiene sentido con más de uno. */
  grips: readonly GripSelection[];
  value: GripFilter;
  onChange: (filter: GripFilter) => void;
}

/** Elegir con qué agarre se ven los récords, la evolución y el historial de un ejercicio. */
export function GripFilterBar({ grips, value, onChange }: GripFilterBarProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.root}>
      <Text style={[styles.label, { color: colors.textMuted }]}>Ver por agarre</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {grips.map((grip) => (
          <Chip
            key={`${grip.grip ?? ''}|${grip.gripWidth ?? ''}`}
            label={describeGrip(grip) ?? 'Sin agarre'}
            selected={value !== 'all' && sameGrip(value, grip)}
            onPress={() => onChange(grip)}
          />
        ))}
        <Chip label="Todos" selected={value === 'all'} onPress={() => onChange('all')} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  chips: { gap: spacing.sm, paddingRight: spacing.lg },
});
