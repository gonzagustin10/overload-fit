import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { Button, type ButtonVariant } from './Button';
import { Text } from './Text';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message?: string;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  cancelLabel?: string;
  /** Tercera acción opcional (ej. "Descartar cambios"); con ella los botones se apilan. */
  extraLabel?: string;
  extraVariant?: ButtonVariant;
  onExtra?: () => void;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Diálogo de confirmación propio (consistente en iOS/Android y testeable). */
export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  confirmVariant = 'primary',
  cancelLabel = 'Cancelar',
  extraLabel,
  extraVariant = 'danger',
  onExtra,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={styles.backdrop} onPress={loading ? undefined : onCancel} accessibilityLabel="Cerrar">
        {/* Pressable interno: evita que tocar el diálogo lo cierre. */}
        <Pressable style={[styles.dialog, { backgroundColor: colors.surface }]} accessibilityRole="alert">
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {message && <Text style={[styles.message, { color: colors.textMuted }]}>{message}</Text>}
          <View style={extraLabel ? styles.actionsStacked : styles.actions}>
            {extraLabel ? (
              <>
                <Button title={confirmLabel} variant={confirmVariant} onPress={onConfirm} loading={loading} />
                <Button title={extraLabel} variant={extraVariant} onPress={() => onExtra?.()} disabled={loading} />
                <Button title={cancelLabel} variant="secondary" onPress={onCancel} disabled={loading} />
              </>
            ) : (
              <>
                <Button title={cancelLabel} variant="secondary" onPress={onCancel} disabled={loading} style={styles.flex} />
                <Button
                  title={confirmLabel}
                  variant={confirmVariant}
                  onPress={onConfirm}
                  loading={loading}
                  style={styles.flex}
                />
              </>
            )}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dialog: { borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md },
  title: { fontSize: fontSize.lg, fontWeight: '700' },
  message: { fontSize: fontSize.md },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  actionsStacked: { gap: spacing.sm, marginTop: spacing.sm },
  flex: { flex: 1 },
});
