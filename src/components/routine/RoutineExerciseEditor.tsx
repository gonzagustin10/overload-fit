import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { RoutineExerciseConfig } from '../../store/useRoutineStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { RoutineExerciseDraft } from '../../types/types';
import { Card } from '../ui/Card';
import { formatRepRange, parseRepRange } from '../../utils/repRange';
import { Stepper } from '../ui/Stepper';
import { TextField } from '../ui/TextField';
import type { DragHandleInfo } from './DraggableList';
import { Text } from '../ui/Text';

const MAX_REST_SECONDS = 600;

interface RoutineExerciseEditorProps {
  name: string;
  subtitle?: string;
  config: RoutineExerciseDraft;
  index: number;
  total: number;
  onChange: (config: Partial<RoutineExerciseConfig>) => void;
  /** Mover una posición (acciones de accesibilidad del handle). */
  onMove: (direction: -1 | 1) => void;
  /** Handle de arrastre; sin él no se muestra. */
  dragHandle?: DragHandleInfo;
  onRemove: () => void;
}

const formatRest = (seconds: number): string =>
  seconds >= 60 && seconds % 60 === 0 ? `${seconds / 60} min` : `${seconds} s`;

export function RoutineExerciseEditor({
  name,
  subtitle,
  config,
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

  const iconButton = (
    icon: ComponentProps<typeof Ionicons>['name'],
    label: string,
    onPress: () => void,
    disabled = false,
    color = colors.textMuted,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Ionicons name={icon} size={icon === 'trash-outline' ? 18 : 22} color={color} />
    </Pressable>
  );

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <View style={[styles.position, { backgroundColor: colors.primaryMuted }]}>
          <Text mono style={[styles.positionText, { color: colors.primaryStrong }]}>
            {index + 1}
          </Text>
        </View>
        <View style={styles.titleBlock}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
            {name}
          </Text>
          {subtitle && <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>}
        </View>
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
            style={[styles.iconButton, dragHandle.isDragging && { backgroundColor: colors.primaryMuted }]}
          >
            <Ionicons
              name="reorder-three"
              size={26}
              color={dragHandle.isDragging ? colors.primary : colors.textMuted}
            />
          </View>
        )}
        {iconButton('trash-outline', `Quitar ${name}`, onRemove, false, colors.danger)}
      </View>

      <View style={styles.controls}>
        <View style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}>
          <Stepper
            label="Series"
            value={config.targetSets}
            min={1}
            max={20}
            onChange={(targetSets) => onChange({ targetSets })}
          />
        </View>
        <View style={[styles.tile, styles.repsTile, { backgroundColor: colors.surfaceMuted }]}>
          <TextField
            label="Reps objetivo"
            value={repsText}
            onChangeText={handleRepsChange}
            onBlur={() => repsResult.ok && setRepsDraft(null)}
            placeholder="8-10"
            keyboardType="numbers-and-punctuation"
            maxLength={7}
            error={repsResult.ok ? null : repsResult.error}
          />
        </View>
        <View style={[styles.tile, { backgroundColor: colors.surfaceMuted }]}>
          <Stepper
            label="Descanso"
            value={config.restSeconds}
            min={0}
            max={MAX_REST_SECONDS}
            step={15}
            format={formatRest}
            onChange={(restSeconds) => onChange({ restSeconds })}
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md, padding: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  position: {
    width: 28,
    height: 28,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  positionText: { fontSize: fontSize.sm, fontWeight: '700' },
  titleBlock: { flex: 1 },
  name: { fontSize: fontSize.md, fontWeight: '600' },
  subtitle: { fontSize: fontSize.xs },
  iconButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexBasis: '48%',
    flexGrow: 1,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  repsTile: { alignItems: 'stretch' },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.3 },
});
