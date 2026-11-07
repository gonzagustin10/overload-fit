import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { MAX_BODY_WEIGHT_KG, MIN_BODY_WEIGHT_KG } from '../../db/repositories/BodyWeightRepository';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { BodyWeightLog, LocalDateString, WeightUnit } from '../../types/types';
import { addDays, parseLocalDate, toLocalDate } from '../../utils/dates';
import { formatWeight, parseNumericInput } from '../../utils/format';
import { fromDisplayWeight } from '../../utils/units';
import { Button } from '../ui/Button';
import { TextField } from '../ui/TextField';
import { Text } from '../ui/Text';

interface LogBodyWeightDialogProps {
  visible: boolean;
  unit: WeightUnit;
  /** Registros existentes: para precargar el último peso y avisar si el día ya tiene uno. */
  existing: readonly BodyWeightLog[];
  onSave: (loggedOn: LocalDateString, weightKg: number) => Promise<void>;
  onClose: () => void;
}

const dayLabel = (date: LocalDateString, today: LocalDateString): string => {
  if (date === today) return 'Hoy';
  if (date === addDays(today, -1)) return 'Ayer';
  return parseLocalDate(date).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' });
};

/** Registrar el peso de un día (hoy por defecto; se puede ir hacia atrás, nunca a futuro). */
export function LogBodyWeightDialog({ visible, unit, existing, onSave, onClose }: LogBodyWeightDialogProps) {
  const { colors } = useTheme();
  const today = toLocalDate();
  const [date, setDate] = useState(today);
  const [text, setText] = useState(() => (existing[0] ? formatWeight(existing[0].weightKg, unit) : ''));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = parseNumericInput(text, { decimals: true });
  const weightKg = parsed === null ? null : fromDisplayWeight(parsed, unit);
  const inRange = weightKg !== null && weightKg >= MIN_BODY_WEIGHT_KG && weightKg <= MAX_BODY_WEIGHT_KG;
  const replaces = existing.find((w) => w.loggedOn === date);

  const save = async () => {
    if (weightKg === null || !inRange) return;
    setSaving(true);
    setError(null);
    try {
      await onSave(date, weightKg);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el peso.');
    } finally {
      setSaving(false);
    }
  };

  const arrow = (icon: 'chevron-back' | 'chevron-forward', enabled: boolean, delta: number, label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      hitSlop={8}
      onPress={() => setDate(addDays(date, delta))}
      style={[styles.arrow, { backgroundColor: colors.surfaceMuted }, !enabled && styles.disabled]}
    >
      <Ionicons name={icon} size={20} color={colors.text} />
    </Pressable>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={saving ? undefined : onClose} accessibilityLabel="Cerrar">
        <Pressable style={[styles.dialog, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.text }]}>Registrar peso</Text>

          <View style={styles.dateRow}>
            {arrow('chevron-back', true, -1, 'Día anterior')}
            <Text style={[styles.date, { color: colors.text }]} accessibilityLiveRegion="polite">
              {dayLabel(date, today)}
            </Text>
            {arrow('chevron-forward', date < today, 1, 'Día siguiente')}
          </View>

          <TextField
            label={`Peso (${unit})`}
            value={text}
            onChangeText={setText}
            keyboardType="decimal-pad"
            selectTextOnFocus
            autoFocus
            maxLength={6}
            error={
              text.length > 0 && !inRange
                ? `Ingresá un peso entre ${formatWeight(MIN_BODY_WEIGHT_KG, unit)} y ${formatWeight(MAX_BODY_WEIGHT_KG, unit)} ${unit}.`
                : null
            }
          />
          {replaces && (
            <Text style={[styles.caption, { color: colors.textMuted }]}>
              Ya registraste {formatWeight(replaces.weightKg, unit)} {unit} ese día: se va a reemplazar.
            </Text>
          )}
          {error && <Text style={[styles.caption, { color: colors.danger }]}>{error}</Text>}

          <View style={styles.actions}>
            <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={saving} style={styles.flex} />
            <Button
              title={replaces ? 'Reemplazar' : 'Guardar'}
              onPress={() => void save()}
              loading={saving}
              disabled={!inRange}
              style={styles.flex}
            />
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: spacing.xl },
  dialog: { borderRadius: radius.xl, borderWidth: 1, padding: spacing.xl, gap: spacing.md },
  title: { fontSize: fontSize.xl, fontWeight: '800' },
  dateRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  date: { flex: 1, textAlign: 'center', fontSize: fontSize.md, fontWeight: '700', textTransform: 'capitalize' },
  arrow: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  disabled: { opacity: 0.35 },
  caption: { fontSize: fontSize.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  flex: { flex: 1 },
});
