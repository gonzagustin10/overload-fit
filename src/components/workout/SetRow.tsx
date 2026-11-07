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
  /** La serie bate un récord: la insignia pasa a trofeo verde. */
  isPR?: boolean;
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
  width,
  value,
  decimals,
  label,
  done,
  onChange,
}: {
  width: number;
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
      style={[styles.input, { width, color: colors.text, backgroundColor: done ? 'transparent' : colors.surfaceMuted, fontFamily: fontFamily.monoBold }]}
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

function SetRowComponent({ set, exerciseName, unit, displayNumber, showRpe, isPR = false, previous, onUpdate, onToggleComplete, onRemove }: SetRowProps) {
  const { colors } = useTheme();
  const [typeSheetOpen, setTypeSheetOpen] = useState(false);
  const label = `${exerciseName}, serie ${set.setNumber}`;
  const special = set.setType !== 'normal';
  // v0 separa con espacios: "40 × 8" (la etiqueta accesible usa el texto original).
  const previousText = previous.replace('×', ' × ');
  const badgeBg = isPR ? colors.success : special ? colors.primaryMuted : colors.surfaceMuted;
  const badgeFg = isPR ? colors.background : special ? colors.primary : colors.textMuted;

  return (
    <View style={[styles.row, set.isCompleted && { backgroundColor: colors.successMuted }]} testID={`set-row-${set.id}`}>
      <View style={styles.grid}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${label}: ${SET_TYPE_LABELS[set.setType].name}${isPR ? ', nuevo récord' : ''}. Tocar para cambiar el tipo o eliminarla`}
          onPress={() => setTypeSheetOpen(true)}
          style={[styles.setBadge, { backgroundColor: badgeBg }]}
        >
          {isPR ? (
            <Ionicons name="trophy" size={14} color={badgeFg} />
          ) : (
            <Text mono style={[styles.setBadgeText, { color: badgeFg }]}>
              {badgeText(set.setType, displayNumber)}
            </Text>
          )}
        </Pressable>

        <Text
          mono
          style={[styles.previous, { color: colors.textMuted }]}
          numberOfLines={1}
          accessibilityLabel={previous === '—' ? `${label}: sin sesión anterior` : `${label}: sesión anterior ${previous.replace('×', ' por ')}`}
        >
          {previousText}
        </Text>

        <NumericCell
          width={SET_ROW_COLUMNS.weight}
          value={toDisplayWeight(set.weightKg, unit)}
          decimals
          label={`Peso en ${unit}, ${label}`}
          done={set.isCompleted}
          onChange={(weight) => onUpdate(set.id, { weightKg: fromDisplayWeight(weight, unit) })}
        />
        <NumericCell
          width={SET_ROW_COLUMNS.reps}
          value={set.reps}
          decimals={false}
          label={`Repeticiones, ${label}`}
          done={set.isCompleted}
          onChange={(reps) => onUpdate(set.id, { reps })}
        />

        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: set.isCompleted }}
          accessibilityLabel={`Completar ${label}`}
          onPress={() => onToggleComplete(set.id, !set.isCompleted)}
          hitSlop={4}
          style={[
            styles.check,
            {
              backgroundColor: set.isCompleted ? colors.success : 'transparent',
              borderColor: set.isCompleted ? colors.success : INPUT_BORDER(colors.text),
            },
          ]}
        >
          {set.isCompleted && <Ionicons name="checkmark" size={22} color={colors.background} />}
        </Pressable>
      </View>

      {/* Función propia de la app (v0 no la muestra): RPE solo si está activado en el perfil. */}
      {showRpe && (
        <View style={styles.rpeRow}>
          <Text style={[styles.rpeLabel, { color: colors.textMuted }]}>RPE</Text>
          <RpeCell value={set.rpe} label={`RPE, ${label}`} done={set.isCompleted} onChange={(rpe) => onUpdate(set.id, { rpe })} />
        </View>
      )}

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

/** Columnas de v0: grid-cols-[28px_1fr_64px_56px_44px] gap-2. */
export const SET_ROW_COLUMNS = { set: 28, weight: 64, reps: 56, check: 44, rpe: 64, gap: 8 } as const;

/** `border-input` de v0: texto al 14 % de opacidad (equivale a rgb(10 10 11 / .14) en claro). */
const INPUT_BORDER = (text: string): string => `${text}24`;

const styles = StyleSheet.create({
  row: { borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  grid: { flexDirection: 'row', alignItems: 'center', gap: SET_ROW_COLUMNS.gap },
  setBadge: {
    width: SET_ROW_COLUMNS.set,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setBadgeText: { fontSize: 12, fontWeight: '700' },
  previous: { flex: 1, fontSize: 14 },
  input: {
    height: 44,
    borderRadius: 8,
    textAlign: 'center',
    fontSize: fontSize.lg,
    fontVariant: ['tabular-nums'],
    padding: 0,
  },
  check: {
    width: SET_ROW_COLUMNS.check,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rpe: { width: SET_ROW_COLUMNS.rpe, flex: 0 },
  rpeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: 4, paddingLeft: SET_ROW_COLUMNS.set + SET_ROW_COLUMNS.gap },
  rpeLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' },
});
