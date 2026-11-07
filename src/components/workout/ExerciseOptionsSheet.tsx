import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ComponentProps } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useProfileStore } from '../../store/useProfileStore';
import type { ActiveExercise, ReplacementOption } from '../../store/useWorkoutStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { Exercise } from '../../types/types';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import { EQUIPMENT_LABELS } from '../../utils/labels';
import { formatSuggestion } from '../../utils/workoutSummary';
import { InjuryCaution } from '../exercises/InjuryCaution';
import { Text } from '../ui/Text';

interface ExerciseOptionsSheetProps {
  /** Ejercicio sobre el que se abrió el menú (null: cerrado). */
  exercise: ActiveExercise | null;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
  loadReplacements: () => Promise<ReplacementOption[]>;
  onReplace: (replacement: Exercise) => Promise<void>;
  onClose: () => void;
}

type SheetView = 'menu' | 'replace';

/**
 * Menú de un ejercicio durante la sesión: cambiar su lugar o reemplazarlo (p. ej. la máquina
 * está ocupada). Los cambios valen solo para esta sesión; la rutina no se modifica.
 * Montarlo con `key` = id del ejercicio, así cada apertura arranca en el menú principal.
 */
export function ExerciseOptionsSheet({
  exercise,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
  loadReplacements,
  onReplace,
  onClose,
}: ExerciseOptionsSheetProps) {
  const { colors } = useTheme();
  const unit = useProfileStore((s) => s.profile.weightUnit);
  const [view, setView] = useState<SheetView>('menu');
  const [options, setOptions] = useState<ReplacementOption[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const started = exercise?.sets.some((s) => s.isCompleted) ?? false;

  const openReplace = async () => {
    setView('replace');
    setError(null);
    try {
      setOptions(await loadReplacements());
    } catch (e) {
      setError(getFriendlyErrorMessage(e));
      setOptions([]);
    }
  };

  const choose = async (replacement: Exercise) => {
    setBusy(true);
    setError(null);
    try {
      await onReplace(replacement);
      onClose();
    } catch (e) {
      setError(getFriendlyErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <Modal visible={exercise !== null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={busy ? undefined : onClose} accessibilityLabel="Cerrar">
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
            {view === 'menu' ? exercise?.exercise.name : `Reemplazar ${exercise?.exercise.name ?? ''}`}
          </Text>

          {view === 'menu' ? (
            <View style={styles.list}>
              <Action icon="arrow-up" label="Subir" disabled={!canMoveUp} onPress={() => { onMoveUp(); onClose(); }} />
              <Action icon="arrow-down" label="Bajar" disabled={!canMoveDown} onPress={() => { onMoveDown(); onClose(); }} />
              <Action
                icon="swap-horizontal"
                label="Reemplazar ejercicio"
                hint={started ? 'Ya tiene series completadas.' : 'Por ejemplo, si la máquina está ocupada.'}
                disabled={started}
                onPress={() => void openReplace()}
              />
              <Text style={[styles.caption, { color: colors.textMuted }]}>
                Los cambios valen solo para esta sesión: la próxima vuelve al orden de tu rutina.
              </Text>
            </View>
          ) : (
            <>
              <Text style={[styles.caption, { color: colors.textMuted }]}>
                Mismo objetivo ({exercise?.targetSets} × {exercise?.repRangeMin}-{exercise?.repRangeMax}). El peso sale del
                historial de cada ejercicio.
              </Text>
              {options === null ? (
                <ActivityIndicator color={colors.primary} style={styles.loading} />
              ) : (
                <ScrollView style={styles.scroll} contentContainerStyle={styles.list}>
                  {options.length === 0 && !error && (
                    <Text style={[styles.caption, { color: colors.textMuted }]}>No hay alternativas disponibles.</Text>
                  )}
                  {options.map(({ exercise: option, suggestion }) => (
                    <Pressable
                      key={option.id}
                      accessibilityRole="button"
                      accessibilityLabel={`Reemplazar por ${option.name}`}
                      disabled={busy}
                      onPress={() => void choose(option)}
                      style={({ pressed }) => [
                        styles.option,
                        { borderColor: colors.border, backgroundColor: pressed ? colors.primaryMuted : 'transparent' },
                      ]}
                    >
                      <Text style={[styles.optionName, { color: colors.text }]}>{option.name}</Text>
                      <Text style={[styles.caption, { color: colors.textMuted }]}>
                        {EQUIPMENT_LABELS[option.equipment]} ·{' '}
                        {exercise ? formatSuggestion(suggestion, exercise, unit) : ''}
                      </Text>
                      <InjuryCaution exerciseId={option.id} />
                    </Pressable>
                  ))}
                </ScrollView>
              )}
              <Action icon="arrow-back" label="Volver" disabled={busy} onPress={() => setView('menu')} />
            </>
          )}

          {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Action({
  icon,
  label,
  hint,
  disabled = false,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  label: string;
  hint?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.action, { opacity: disabled ? 0.4 : 1, backgroundColor: pressed ? colors.primaryMuted : 'transparent' }]}
    >
      <View style={[styles.actionIcon, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name={icon} size={18} color={colors.primaryStrong} />
      </View>
      <View style={styles.flex}>
        <Text style={[styles.actionLabel, { color: colors.text }]}>{label}</Text>
        {hint && <Text style={[styles.caption, { color: colors.textMuted }]}>{hint}</Text>}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: spacing.xl,
    paddingBottom: spacing.xl * 1.5,
    gap: spacing.md,
    maxHeight: '85%',
  },
  title: { fontSize: fontSize.lg, fontWeight: '700' },
  list: { gap: spacing.sm },
  scroll: { flexGrow: 0 },
  loading: { marginVertical: spacing.xl },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  actionIcon: { width: 36, height: 36, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  actionLabel: { fontSize: fontSize.md, fontWeight: '600' },
  option: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  optionName: { fontSize: fontSize.md, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  flex: { flex: 1 },
});
