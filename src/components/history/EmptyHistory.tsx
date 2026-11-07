import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { radius, spacing, useTheme } from '../../theme/theme';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

/** EmptyState de v0: caja punteada con ícono, texto y botón "Importar CSV". */
export function EmptyHistory({ onImport }: { onImport: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.box, { borderColor: colors.border, backgroundColor: `${colors.surface}80` }]}>
      <View style={[styles.icon, { backgroundColor: colors.primaryMuted }]}>
        <Ionicons name="calendar-clear-outline" size={28} color={colors.primaryStrong} />
      </View>
      <View style={styles.texts}>
        <Text style={[styles.title, { color: colors.text }]}>Sin sesiones registradas</Text>
        <Text style={[styles.description, { color: colors.textMuted }]}>
          Cuando termines tu primer entrenamiento lo vas a ver acá. También podés importar tu historial.
        </Text>
      </View>
      <Button title="Importar CSV" icon="cloud-upload-outline" onPress={onImport} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    paddingHorizontal: spacing.xl,
    paddingVertical: 40,
  },
  icon: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  texts: { gap: spacing.xs, alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '600', textAlign: 'center' },
  description: { fontSize: 14, textAlign: 'center' },
});
