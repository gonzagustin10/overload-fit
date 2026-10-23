import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import type { ActiveSet, SetUpdate } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { UUID, WeightUnit } from '../../types/types';
import { formatWeight, parseNumericInput } from '../../utils/format';
import { fromDisplayWeight, toDisplayWeight } from '../../utils/units';

interface SetRowProps {
  set: ActiveSet;
  exerciseName: string;
  /** Unidad en la que se muestra y carga el peso (en el store siempre es kg). */
  unit: WeightUnit;
  onUpdate: (setId: UUID, fields: SetUpdate) => void;
  onToggleComplete: (setId: UUID, completed: boolean) => void;
  onRemove: (setId: UUID) => void;
}

/**
 * Input numérico con estado de texto local: permite escribir valores intermedios
 * ("42," o vacío) sin pisar el store. Solo se propaga cuando el número es válido,
 * y al perder el foco se vuelve al último valor válido.
 */
function NumericCell({
  value,
  decimals,
  label,
  onChange,
}: {
  value: number;
  decimals: boolean;
  label: string;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  const display = decimals ? formatWeight(value) : String(value);
  const [text, setText] = useState(display);
  const [syncedValue, setSyncedValue] = useState(value);

  // Si el valor cambia desde afuera (ej. retomar sesión), se refleja en el input.
  // Se ajusta durante el render (patrón recomendado por React) en vez de en un efecto,
  // para evitar un render extra por cada serie.
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (parseNumericInput(text, { decimals }) !== value) setText(display);
  }

  return (
    <TextInput
      value={text}
      onChangeText={(next) => {
        setText(next);
        const parsed = parseNumericInput(next, { decimals });
        if (parsed !== null && parsed !== value) onChange(parsed);
      }}
      onBlur={() => setText(display)}
      keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
      selectTextOnFocus
      maxLength={decimals ? 6 : 3}
      accessibilityLabel={label}
      style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceMuted }]}
    />
  );
}

function SetRowComponent({ set, exerciseName, unit, onUpdate, onToggleComplete, onRemove }: SetRowProps) {
  const { colors } = useTheme();
  const label = `${exerciseName}, serie ${set.setNumber}`;

  return (
    <View
      style={[styles.row, set.isCompleted && { backgroundColor: colors.successMuted }]}
      testID={`set-row-${set.id}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${set.isWarmup ? 'calentamiento' : 'trabajo'}. Tocar para cambiar`}
        onPress={() => onUpdate(set.id, { isWarmup: !set.isWarmup })}
        style={[styles.setBadge, { backgroundColor: set.isWarmup ? colors.primaryMuted : colors.surfaceMuted }]}
      >
        <Text style={[styles.setBadgeText, { color: set.isWarmup ? colors.primary : colors.text }]}>
          {set.isWarmup ? 'C' : set.setNumber}
        </Text>
      </Pressable>

      <NumericCell
        value={toDisplayWeight(set.weightKg, unit)}
        decimals
        label={`Peso en ${unit}, ${label}`}
        onChange={(weight) => onUpdate(set.id, { weightKg: fromDisplayWeight(weight, unit) })}
      />
      <NumericCell
        value={set.reps}
        decimals={false}
        label={`Repeticiones, ${label}`}
        onChange={(reps) => onUpdate(set.id, { reps })}
      />

      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: set.isCompleted }}
        accessibilityLabel={`Completar ${label}`}
        onPress={() => onToggleComplete(set.id, !set.isCompleted)}
        hitSlop={6}
        style={[
          styles.check,
          {
            backgroundColor: set.isCompleted ? colors.success : 'transparent',
            borderColor: set.isCompleted ? colors.success : colors.border,
          },
        ]}
      >
        {set.isCompleted && <Ionicons name="checkmark" size={20} color="#FFFFFF" />}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Eliminar ${label}`}
        onPress={() => onRemove(set.id)}
        hitSlop={6}
        style={styles.remove}
      >
        <Ionicons name="close" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}

/** Memoizada: con estado inmutable, solo se re-renderiza la serie que cambió. */
export const SetRow = memo(SetRowComponent);

export const SET_ROW_COLUMNS = { set: 36, check: 36, remove: 24 } as const;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
  },
  setBadge: {
    width: SET_ROW_COLUMNS.set,
    height: 32,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setBadgeText: { fontSize: fontSize.sm, fontWeight: '700' },
  input: {
    flex: 1,
    height: 40,
    borderRadius: radius.sm,
    textAlign: 'center',
    fontSize: fontSize.md,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  check: {
    width: SET_ROW_COLUMNS.check,
    height: 36,
    borderRadius: radius.sm,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remove: { width: SET_ROW_COLUMNS.remove, alignItems: 'center' },
});
