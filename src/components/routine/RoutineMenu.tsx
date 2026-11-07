import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { Text } from '../ui/Text';

export interface RoutineMenuAction {
  key: string;
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  danger?: boolean;
  onPress: () => void;
}

interface RoutineMenuProps {
  visible: boolean;
  title: string;
  actions: readonly RoutineMenuAction[];
  onClose: () => void;
}

/** Hoja de acciones de una rutina (menú "⋯"): Editar, Usar como activa, Eliminar. */
export function RoutineMenu({ visible, title, actions, onClose }: RoutineMenuProps) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar menú">
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.textMuted }]} numberOfLines={1}>
            {title}
          </Text>
          <View>
            {actions.map((action) => (
              <Pressable
                key={action.key}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                onPress={() => {
                  onClose();
                  action.onPress();
                }}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surfaceMuted }]}
              >
                <Ionicons name={action.icon} size={20} color={action.danger ? colors.danger : colors.text} />
                <Text style={[styles.label, { color: action.danger ? colors.danger : colors.text }]}>
                  {action.label}
                </Text>
              </Pressable>
            ))}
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
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  title: { fontSize: fontSize.sm, fontWeight: '700' },
  item: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
  },
  label: { fontSize: fontSize.md, fontWeight: '600' },
});
