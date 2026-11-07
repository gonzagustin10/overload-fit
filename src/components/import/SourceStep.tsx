import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { ImportSource } from '../../utils/import/types';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Text } from '../ui/Text';

const SOURCES: readonly { source: ImportSource; name: string; steps: readonly string[] }[] = [
  {
    source: 'hevy',
    name: 'Hevy',
    steps: [
      'Abrí Hevy y andá a tu Perfil → Ajustes (⚙).',
      'Entrá en "Exportar e importar datos" y tocá "Exportar datos".',
      'Elegí exportar tus entrenamientos y guardá el archivo CSV en el teléfono (o en Drive).',
    ],
  },
  {
    source: 'strong',
    name: 'Strong',
    steps: [
      'Abrí Strong y andá a tu Perfil → Ajustes (⚙).',
      'Tocá la opción para exportar los datos de Strong.',
      'Guardá el archivo CSV en el teléfono (o en Drive).',
    ],
  },
];

interface SourceStepProps {
  busy: boolean;
  error: string | null;
  onChoose: (source: ImportSource) => void;
}

/** Paso 1: de qué app venís y cómo exportar el historial. */
export function SourceStep({ busy, error, onChoose }: SourceStepProps) {
  const { colors } = useTheme();
  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.text }]}>Importá tu historial</Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Traé tus entrenamientos anteriores para que la app sugiera tus pesos desde el primer día. Elegí la app de la que venís.
      </Text>

      {SOURCES.map(({ source, name, steps }) => (
        <Card key={source}>
          <View style={styles.row}>
            <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted }]}>
              <Ionicons name="download-outline" size={22} color={colors.primaryStrong} />
            </View>
            <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
          </View>
          {steps.map((step, i) => (
            <View key={i} style={styles.stepRow}>
              <View style={[styles.num, { backgroundColor: colors.surfaceMuted }]}>
                <Text mono style={[styles.numText, { color: colors.textMuted }]}>
                  {i + 1}
                </Text>
              </View>
              <Text style={[styles.caption, styles.stepText, { color: colors.text }]}>{step}</Text>
            </View>
          ))}
          <Button
            title={`Elegir el archivo de ${name}`}
            icon="document-outline"
            loading={busy}
            disabled={busy}
            onPress={() => onChoose(source)}
          />
        </Card>
      ))}

      {error && (
        <Text style={[styles.caption, { color: colors.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        No se borra ni se modifica nada de lo que ya tenés: solo se agregan sesiones nuevas. Antes de guardar vas a ver un resumen.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  heading: { fontSize: fontSize.xl, fontWeight: '800' },
  caption: { fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { fontSize: fontSize.lg, fontWeight: '700' },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  num: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  numText: { fontSize: 11, fontWeight: '700' },
  stepText: { flex: 1 },
});
