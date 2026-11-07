import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { ImportSource } from '../../utils/import/types';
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
  const [source, setSource] = useState<ImportSource>('strong');
  const current = SOURCES.find((s) => s.source === source) ?? SOURCES[0]!;
  return (
    <View style={styles.container}>
      <Text style={[styles.heading, { color: colors.text }]}>Importá tu historial</Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Traé tus entrenamientos anteriores para que la app sugiera tus pesos desde el primer día. Elegí la app de la que venís.
      </Text>

      <View style={styles.sources} accessibilityRole="radiogroup" accessibilityLabel="App de origen">
        {SOURCES.map(({ source: id, name: label }) => {
          const active = id === source;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              onPress={() => setSource(id)}
              style={[
                styles.sourceOption,
                { backgroundColor: colors.surface, borderColor: active ? colors.primary : colors.border },
              ]}
            >
              <Text style={[styles.name, { color: colors.text }]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Card>
        <Text style={[styles.label, { color: colors.text }]}>Cómo exportar desde {current.name}</Text>
        {current.steps.map((step, i) => (
          <View key={i} style={styles.stepRow}>
            <View style={[styles.num, { backgroundColor: colors.surfaceMuted }]}>
              <Text mono style={[styles.numText, { color: colors.textMuted }]}>
                {i + 1}
              </Text>
            </View>
            <Text style={[styles.caption, styles.stepText, { color: colors.text }]}>{step}</Text>
          </View>
        ))}
      </Card>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tocá para elegir un archivo CSV"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={() => onChoose(source)}
        style={({ pressed }) => [
          styles.dropZone,
          { borderColor: colors.primary, backgroundColor: pressed ? colors.primaryMuted : colors.surface, opacity: busy ? 0.6 : 1 },
        ]}
      >
        {busy ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted }]}>
            <Ionicons name="cloud-upload-outline" size={26} color={colors.primaryStrong} />
          </View>
        )}
        <Text style={[styles.dropTitle, { color: colors.text }]}>Tocá para elegir un archivo CSV</Text>
        <Text style={[styles.caption, { color: colors.textMuted }]}>Exportación de {current.name}</Text>
      </Pressable>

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
  label: { fontSize: fontSize.md, fontWeight: '700' },
  sources: { flexDirection: 'row', gap: spacing.sm },
  sourceOption: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, borderWidth: 2, paddingVertical: spacing.md },
  dropZone: {
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderStyle: 'dashed',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
  },
  dropTitle: { fontSize: fontSize.md, fontWeight: '700', textAlign: 'center' },
  iconBox: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  num: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  numText: { fontSize: 11, fontWeight: '700' },
  stepText: { flex: 1 },
});
