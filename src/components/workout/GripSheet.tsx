import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { getGripOptions } from '../../data/exerciseGrips';
import type { ActiveExercise } from '../../store/useWorkoutStore';
import { fontSize, spacing, useTheme } from '../../theme/theme';
import type { GripSelection } from '../../types/types';
import { GripPicker } from '../exercises/GripPicker';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

interface GripSheetProps {
  /** Ejercicio sobre el que se abrió la hoja (null: cerrada). */
  exercise: ActiveExercise | null;
  onChange: (selection: GripSelection) => void;
  onClose: () => void;
}

/**
 * Cambia el agarre de un ejercicio durante la sesión. Las series ya hechas conservan el suyo; las
 * que faltan pasan al nuevo agarre y, si todavía no empezó, se sugiere el peso de ese agarre.
 */
export function GripSheet({ exercise, onChange, onClose }: GripSheetProps) {
  const { colors } = useTheme();
  const options = exercise ? getGripOptions(exercise.exercise) : null;

  return (
    <Modal visible={exercise !== null && options !== null} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar">
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]}>Agarre</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]} numberOfLines={2}>
            {exercise?.exercise.name}
          </Text>
          {exercise && options && (
            <View style={styles.picker}>
              <GripPicker options={options} value={exercise} onChange={onChange} />
            </View>
          )}
          <Text style={[styles.caption, { color: colors.textMuted }]}>
            Los récords y el peso sugerido se calculan por agarre. Las series ya hechas conservan el suyo.
          </Text>
          <Button title="Listo" size="lg" fullWidth onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  title: { fontSize: fontSize.lg, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  picker: { paddingVertical: spacing.sm },
});
