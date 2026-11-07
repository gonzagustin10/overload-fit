import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { ActiveSet, SetUpdate } from '../../store/useWorkoutStore';
import { fontFamily, fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { SetType, UUID, WeightUnit } from '../../types/types';
import { formatWeight, parseNumericInput } from '../../utils/format';
import { SET_TYPE_LABELS } from '../../utils/labels';
import { fromDisplayWeight, toDisplayWeight } from '../../utils/units';
import { SetTypeSheet } from './SetTypeSheet';
import { Text } from '../ui/Text';

interface SetRowProps {
  set: ActiveSet;
  exerciseName: string;
  /** Unidad en la que se muestra y carga el peso (en el store siempre es kg). */
  unit: WeightUnit;
  /** Número a mostrar en la insignia (cuenta solo las series que no son de calentamiento). */
  displayNumber: number;
  /** Muestra el campo RPE (ajuste del perfil). */
  showRpe: boolean;
  /** Texto de la columna "Anterior" (kg×reps de la última sesión, o "—"). */
  previous: string;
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
  done,
  onChange,
}: {
  value: number;
  decimals: boolean;
  label: string;
  done: boolean;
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
      style={[styles.input, { color: colors.text, backgroundColor: done ? 'transparent' : colors.surfaceMuted, fontFamily: fontFamily.monoBold }]}
    />
  );
}

/** RPE (1-10, admite medios). Vacío = sin registrar. */
function RpeCell({ value, label, done, onChange }: { value: number | null; label: string; done: boolean; onChange: (rpe: number | null) => void }) {
  const { colors } = useTheme();
  const [text, setText] = useState(value === null ? '' : String(value));
  const [syncedValue, setSyncedValue] = useState(value);
  if (value !== syncedValue) {
    setSyncedValue(value);
    setText(value === null ? '' : String(value));
  }

  return (
    <TextInput
      value={text}
      placeholder="–"
      onChangeText={(next) => {
        setText(next);
        if (next.trim() === '') return onChange(null);
        const parsed = parseNumericInput(next, { decimals: true });
        if (parsed !== null && parsed >= 1 && parsed <= 10 && (parsed * 2) % 1 === 0) onChange(parsed);
      }}
      onBlur={() => setText(value === null ? '' : String(value))}
      keyboardType="decimal-pad"
      selectTextOnFocus
      maxLength={4}
      accessibilityLabel={label}
      accessibilityHint="Esfuerzo percibido de 1 a 10"
      placeholderTextColor={colors.textMuted}
      style={[styles.input, styles.rpe, { color: colors.text, backgroundColor: done ? 'transparent' : colors.surfaceMuted, fontFamily: fontFamily.monoBold }]}
    />
  );
}

const badgeText = (setType: SetType, displayNumber: number): string =>
  setType === 'normal' ? String(displayNumber) : SET_TYPE_LABELS[setType].short;

function SetRowComponent({ set, exerciseName, unit, displayNumber, showRpe, previous, onUpdate, onToggleComplete, onRemove }: SetRowProps) {
  const { colors } = useTheme();
  const [typeSheetOpen, setTypeSheetOpen] = useState(false);
  const label = `${exerciseName}, serie ${set.setNumber}`;
  const special = set.setType !== 'normal';

  return (
    <View
      style={[styles.row, set.isCompleted && { backgroundColor: colors.successMuted }]}
      testID={`set-row-${set.id}`}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${SET_TYPE_LABELS[set.setType].name}. Tocar para cambiar el tipo`}
        onPress={() => setTypeSheetOpen(true)}
        style={[styles.setBadge, { backgroundColor: special ? colors.primaryMuted : colors.surfaceMuted }]}
      >
        <Text mono style={[styles.setBadgeText, { color: special ? colors.primary : colors.textMuted }]}>
          {badgeText(set.setType, displayNumber)}
        </Text>
      </Pressable>

      <Text
        mono
        style={[styles.previous, { color: colors.textMuted }]}
        numberOfLines={1}
        accessibilityLabel={previous === '—' ? `${label}: sin sesión anterior` : `${label}: sesión anterior ${previous.replace('×', ' por ')}`}
      >
        {previous}
      </Text>

      <NumericCell
        value={toDisplayWeight(set.weightKg, unit)}
        decimals
        label={`Peso en ${unit}, ${label}`}
        done={set.isCompleted}
        onChange={(weight) => onUpdate(set.id, { weightKg: fromDisplayWeight(weight, unit) })}
      />
      <NumericCell
        value={set.reps}
        decimals={false}
        label={`Repeticiones, ${label}`}
        done={set.isCompleted}
        onChange={(reps) => onUpdate(set.id, { reps })}
      />
      {showRpe && (
        <RpeCell value={set.rpe} label={`RPE, ${label}`} done={set.isCompleted} onChange={(rpe) => onUpdate(set.id, { rpe })} />
      )}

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
            borderColor: set.isCompleted ? colors.success : colors.textMuted,
          },
        ]}
      >
        {set.isCompleted && <Ionicons name="checkmark" size={22} color={colors.background} />}
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Eliminar ${label}`}
        onPress={() => onRemove(set.id)}
        hitSlop={10}
        style={styles.remove}
      >
        <Ionicons name="close" size={18} color={colors.textMuted} />
      </Pressable>

      {typeSheetOpen && (
        <SetTypeSheet
          visible
          current={set.setType}
          setLabel={label}
          onSelect={(setType) => onUpdate(set.id, { setType })}
          onRemove={() => onRemove(set.id)}
          onClose={() => setTypeSheetOpen(false)}
        />
      )}
    </View>
  );
}

/** Memoizada: con estado inmutable, solo se re-renderiza la serie que cambió. */
export const SetRow = memo(SetRowComponent);

export const SET_ROW_COLUMNS = { set: 32, previous: 52, rpe: 48, check: 44, remove: 24 } as const;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
  },
  setBadge: {
    width: SET_ROW_COLUMNS.set,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previous: { width: SET_ROW_COLUMNS.previous, fontSize: 11, textAlign: 'center' },
  setBadgeText: { fontSize: fontSize.xs, fontWeight: '700' },
  input: {
    flex: 1,
    height: 44,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: fontSize.lg,
    fontVariant: ['tabular-nums'],
  },
  check: {
    width: SET_ROW_COLUMNS.check,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpe: { flex: 0, width: SET_ROW_COLUMNS.rpe },
  remove: { width: SET_ROW_COLUMNS.remove, alignItems: 'center' },
});
