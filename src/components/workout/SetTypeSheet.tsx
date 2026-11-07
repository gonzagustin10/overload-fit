import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import { SET_TYPES, type SetType } from '../../types/types';
import { SET_TYPE_LABELS } from '../../utils/labels';
import { Text } from '../ui/Text';

interface SetTypeSheetProps {
  visible: boolean;
  current: SetType;
  setLabel: string;
  onSelect: (setType: SetType) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** Elegir el tipo de una serie (normal, calentamiento, descendente, al fallo) o eliminarla. */
export function SetTypeSheet({ visible, current, setLabel, onSelect, onRemove, onClose }: SetTypeSheetProps) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar">
        <Pressable style={[styles.sheet, { backgroundColor: colors.surface }]}>
          <Text style={[styles.title, { color: colors.text }]}>Tipo de serie</Text>
          <Text style={[styles.caption, { color: colors.textMuted }]}>{setLabel}</Text>
          <ScrollView contentContainerStyle={styles.options}>
            {SET_TYPES.map((type) => {
              const selected = type === current;
              const label = SET_TYPE_LABELS[type];
              return (
                <Pressable
                  key={type}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`${label.name}. ${label.description}`}
                  onPress={() => {
                    onSelect(type);
                    onClose();
                  }}
                  style={[
                    styles.option,
                    { borderColor: selected ? colors.primary : colors.border },
                    selected && { backgroundColor: colors.primaryMuted },
                  ]}
                >
                  <View style={[styles.badge, { backgroundColor: colors.surfaceMuted }]}>
                    <Text mono style={[styles.badgeText, { color: colors.text }]}>{label.short || '1'}</Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.name, { color: colors.text }]}>{label.name}</Text>
                    <Text style={[styles.caption, { color: colors.textMuted }]}>{label.description}</Text>
                  </View>
                </Pressable>
              );
            })}
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                onRemove();
                onClose();
              }}
              style={styles.remove}
            >
              <Ionicons name="trash-outline" size={18} color={colors.danger} />
              <Text style={[styles.name, { color: colors.danger }]}>Eliminar serie</Text>
            </Pressable>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: spacing.xl,
    paddingBottom: spacing.xxl,
    gap: spacing.xs,
    maxHeight: '85%',
  },
  title: { fontSize: fontSize.lg, fontWeight: '700' },
  options: { gap: spacing.sm, paddingTop: spacing.md },
  option: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, minHeight: 56 },
  badge: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontWeight: '800' },
  flex: { flex: 1 },
  name: { fontSize: fontSize.md, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  remove: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.md, minHeight: 48 },
});
