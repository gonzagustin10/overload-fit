import { StyleSheet, View } from 'react-native';

import type { GripOptions } from '../../data/exerciseGrips';
import { spacing, useTheme } from '../../theme/theme';
import type { GripSelection } from '../../types/types';
import { GRIP_TYPE_LABELS, GRIP_WIDTH_LABELS } from '../../utils/labels';
import { Chip } from '../ui/Chip';
import { Text } from '../ui/Text';

interface GripPickerProps {
  /** Qué agarres ofrece el ejercicio (ver `getGripOptions`). Una dimensión vacía no se muestra. */
  options: GripOptions;
  value: GripSelection;
  onChange: (next: GripSelection) => void;
}

const HINT = 'Tocá de nuevo para quitarlo.';

/**
 * Elige el agarre de un ejercicio: orientación de las manos (prono, supino, neutro, mixto) y
 * separación (cerrado, medio, ancho). Las dos son opcionales; tocar la opción elegida la quita.
 */
export function GripPicker({ options, value, onChange }: GripPickerProps) {
  const { colors } = useTheme();

  return (
    <View style={styles.root}>
      {options.types.length > 0 && (
        <View style={styles.group}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Agarre</Text>
          <View style={styles.chips}>
            {options.types.map((type) => (
              <Chip
                key={type}
                label={GRIP_TYPE_LABELS[type]}
                selected={value.grip === type}
                accessibilityHint={HINT}
                onPress={() => onChange({ ...value, grip: value.grip === type ? null : type })}
              />
            ))}
          </View>
        </View>
      )}
      {options.widths.length > 0 && (
        <View style={styles.group}>
          <Text style={[styles.label, { color: colors.textMuted }]}>Ancho</Text>
          <View style={styles.chips}>
            {options.widths.map((width) => (
              <Chip
                key={width}
                label={GRIP_WIDTH_LABELS[width]}
                selected={value.gripWidth === width}
                accessibilityHint={HINT}
                onPress={() => onChange({ ...value, gripWidth: value.gripWidth === width ? null : width })}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  group: { gap: spacing.xs },
  label: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
