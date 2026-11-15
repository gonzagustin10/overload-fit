import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import type { GripOptions } from '../../data/exerciseGrips';
import type { RoutineExerciseConfig } from '../../store/useRoutineStore';
import { fontFamily, spacing, useTheme } from '../../theme/theme';
import type { Equipment, RoutineExerciseDraft } from '../../types/types';
import { formatRepRange, parseRepRange } from '../../utils/repRange';
import { ExerciseThumb } from '../exercises/ExerciseThumb';
import { GripPicker } from '../exercises/GripPicker';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';
import type { DragHandleInfo } from './DraggableList';

const MAX_REST_SECONDS = 600;
const MIN_SETS = 1;
const MAX_SETS = 20;
const REST_STEP = 15;

interface RoutineExerciseEditorProps {
  name: string;
  subtitle?: string;
  /** Equipamiento del ejercicio, para la miniatura (como ExerciseThumb de v0). */
  equipment?: Equipment;
  config: RoutineExerciseDraft;
  /** Agarres que admite el ejercicio; sin ellos no se muestra el selector. */
  gripOptions?: GripOptions | null;
  index: number;
  total: number;
  onChange: (config: Partial<RoutineExerciseConfig>) => void;
  /** Mover una posición (acciones de accesibilidad del handle). */
  onMove: (direction: -1 | 1) => void;
  /** Handle de arrastre; sin él no se muestra. */
  dragHandle?: DragHandleInfo;
  onRemove: () => void;
}

/** 90 -> "1:30" (igual que formatClock de v0). */
const formatClock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

export function RoutineExerciseEditor({
  name,
  subtitle,
  equipment,
  config,
  gripOptions,
  index,
  total,
  onChange,
  onMove,
  dragHandle,
  onRemove,
}: RoutineExerciseEditorProps) {
  const { colors } = useTheme();
  // Texto a medio escribir (null = mostrar el rango guardado). Solo manda si es inválido
  // (para mostrar el error) o equivale al rango actual; si el rango cambia desde afuera, gana el guardado.
  const [repsDraft, setRepsDraft] = useState<string | null>(null);
  const draftResult = repsDraft === null ? null : parseRepRange(repsDraft);
  const draftIsCurrent =
    draftResult !== null &&
    (!draftResult.ok || (draftResult.min === config.repRangeMin && draftResult.max === config.repRangeMax));
  const repsText =
    repsDraft !== null && draftIsCurrent ? repsDraft : formatRepRange(config.repRangeMin, config.repRangeMax);
  const repsResult = parseRepRange(repsText);

  const handleRepsChange = (text: string) => {
    setRepsDraft(text);
    const parsed = parseRepRange(text);
    if (parsed.ok) onChange({ repRangeMin: parsed.min, repRangeMax: parsed.max });
  };

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        {dragHandle && (
          <View
            {...dragHandle.handlers}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={`Reordenar ${name}, posición ${index + 1} de ${total}`}
            accessibilityHint="Arrastrá para cambiar el orden."
            accessibilityActions={[
              { name: 'moveUp', label: 'Subir' },
              { name: 'moveDown', label: 'Bajar' },
            ]}
            onAccessibilityAction={(e) => {
              if (e.nativeEvent.actionName === 'moveUp' && index > 0) onMove(-1);
              if (e.nativeEvent.actionName === 'moveDown' && index < total - 1) onMove(1);
            }}
            style={[styles.handle, dragHandle.isDragging && { backgroundColor: colors.primaryMuted }]}
          >
            <Ionicons
              name="reorder-three"
              size={22}
              color={dragHandle.isDragging ? colors.primary : colors.textMuted}
            />
          </View>
        )}
        <ExerciseThumb equipment={equipment ?? 'other'} size={40} />
        <View style={styles.titleBlock}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
            {name}
          </Text>
          {subtitle && <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Quitar ${name}`}
          onPress={onRemove}
          style={({ pressed }) => [styles.remove, pressed && styles.pressed]}
        >
          <Ionicons name="trash-outline" size={16} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={styles.controls}>
        <MiniStepper
          label="Series"
          value={String(config.targetSets)}
          canDec={config.targetSets > MIN_SETS}
          canInc={config.targetSets < MAX_SETS}
          onDec={() => onChange({ targetSets: Math.max(MIN_SETS, config.targetSets - 1) })}
          onInc={() => onChange({ targetSets: Math.min(MAX_SETS, config.targetSets + 1) })}
        />
        <View style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}>
          <Text style={[styles.tileLabel, { color: colors.textMuted }]}>Reps objetivo</Text>
          <TextInput
            value={repsText}
            onChangeText={handleRepsChange}
            onBlur={() => repsResult.ok && setRepsDraft(null)}
            accessibilityLabel="Reps objetivo"
            placeholder="8-10"
            placeholderTextColor={colors.textMuted}
            keyboardType="numbers-and-punctuation"
            maxLength={7}
            style={[styles.repsInput, { color: repsResult.ok ? colors.text : colors.danger }]}
          />
        </View>
        <MiniStepper
          label="Descanso"
          icon
          value={formatClock(config.restSeconds)}
          canDec={config.restSeconds > 0}
          canInc={config.restSeconds < MAX_REST_SECONDS}
          onDec={() => onChange({ restSeconds: Math.max(0, config.restSeconds - REST_STEP) })}
          onInc={() => onChange({ restSeconds: Math.min(MAX_REST_SECONDS, config.restSeconds + REST_STEP) })}
        />
      </View>
      {!repsResult.ok && <Text style={[styles.error, { color: colors.danger }]}>{repsResult.error}</Text>}
      {gripOptions && (
        <View style={styles.grip}>
          <GripPicker
            options={gripOptions}
            value={{ grip: config.grip ?? null, gripWidth: config.gripWidth ?? null }}
            onChange={(next) => onChange(next)}
          />
        </View>
      )}
    </Card>
  );
}

/** Stepper de v0: etiqueta 11 px, botones de 32 con −/+ y valor central en negrita. */
function MiniStepper({
  label,
  value,
  icon,
  canDec,
  canInc,
  onDec,
  onInc,
}: {
  label: string;
  value: string;
  icon?: boolean;
  canDec: boolean;
  canInc: boolean;
  onDec: () => void;
  onInc: () => void;
}) {
  const { colors } = useTheme();
  const button = (name: 'remove' | 'add', enabled: boolean, onPress: () => void, a11y: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      disabled={!enabled}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.stepButton,
        { backgroundColor: colors.surface },
        pressed && styles.pressed,
        !enabled && styles.disabled,
      ]}
    >
      <Ionicons name={name} size={14} color={colors.text} />
    </Pressable>
  );
  return (
    <View style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}>
      <View style={styles.labelRow}>
        {icon && <Ionicons name="timer-outline" size={12} color={colors.textMuted} />}
        <Text style={[styles.tileLabel, { color: colors.textMuted }]}>{label}</Text>
      </View>
      <View style={styles.stepRow}>
        {button('remove', canDec, onDec, `Restar ${label.toLowerCase()}`)}
        <Text mono style={[styles.stepValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </Text>
        {button('add', canInc, onInc, `Sumar ${label.toLowerCase()}`)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 0, padding: spacing.md, borderRadius: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  handle: { width: 28, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  titleBlock: { flex: 1, minWidth: 0 },
  name: { fontSize: 15, fontWeight: '600' },
  subtitle: { fontSize: 12 },
  remove: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  controls: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  tile: { flex: 1, minWidth: 0, gap: spacing.xs, borderRadius: 12, padding: spacing.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  tileLabel: { fontSize: 11, fontWeight: '500' },
  stepRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2 },
  stepButton: { width: 32, height: 32, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  stepValue: { flexShrink: 1, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  repsInput: {
    height: 32,
    padding: 0,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
    fontFamily: fontFamily.monoBold,
  },
  error: { fontSize: 12, marginTop: spacing.xs },
  grip: { marginTop: spacing.md },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.35 },
});
