import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import type { RoutineExerciseConfig } from '../../store/useRoutineStore';
import { fontSize, spacing, useTheme } from '../../theme/theme';
import type { RoutineExerciseDraft } from '../../types/types';
import { Card } from '../ui/Card';
import { Stepper } from '../ui/Stepper';
import { Text } from '../ui/Text';

const MAX_REPS = 50;
const MAX_REST_SECONDS = 600;

interface RoutineExerciseEditorProps {
  name: string;
  subtitle?: string;
  config: RoutineExerciseDraft;
  index: number;
  total: number;
  onChange: (config: Partial<RoutineExerciseConfig>) => void;
  onMove: (direction: -1 | 1) => void;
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
  onRemove,
}: RoutineExerciseEditorProps) {
  const { colors } = useTheme();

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
      hitSlop={8}
      style={({ pressed }) => [styles.iconButton, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Ionicons name={icon} size={20} color={color} />
    </Pressable>
  );

  return (
    <Card>
      <View style={styles.header}>
        <Text style={[styles.position, { color: colors.textMuted }]}>{index + 1}</Text>
        <View style={styles.titleBlock}>
          <Text style={[styles.name, { color: colors.text }]} numberOfLines={2}>
            {name}
          </Text>
          {subtitle && <Text style={[styles.subtitle, { color: colors.textMuted }]}>{subtitle}</Text>}
        </View>
        {iconButton('chevron-up', `Subir ${name}`, () => onMove(-1), index === 0)}
        {iconButton('chevron-down', `Bajar ${name}`, () => onMove(1), index === total - 1)}
        {iconButton('trash-outline', `Quitar ${name}`, onRemove, false, colors.danger)}
      </View>

      <View style={styles.controls}>
        <Stepper
          label="Series"
          value={config.targetSets}
          min={1}
          max={20}
          onChange={(targetSets) => onChange({ targetSets })}
        />
        <Stepper
          label="Reps mín"
          value={config.repRangeMin}
          min={1}
          max={config.repRangeMax}
          onChange={(repRangeMin) => onChange({ repRangeMin })}
        />
        <Stepper
          label="Reps máx"
          value={config.repRangeMax}
          min={config.repRangeMin}
          max={MAX_REPS}
          onChange={(repRangeMax) => onChange({ repRangeMax })}
        />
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
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  position: { fontSize: fontSize.sm, fontWeight: '700', width: 18 },
  titleBlock: { flex: 1 },
  name: { fontSize: fontSize.md, fontWeight: '600' },
  subtitle: { fontSize: fontSize.xs },
  iconButton: { padding: spacing.xs },
  controls: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: spacing.md,
    marginTop: spacing.xs,
  },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.3 },
});
