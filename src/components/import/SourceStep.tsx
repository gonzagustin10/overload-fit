import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { ImportSource } from '../../utils/import/types';
import { Card } from '../ui/Card';
import { SectionTitle } from '../ui/SectionTitle';
import { Text } from '../ui/Text';

const SOURCES: readonly { source: ImportSource; name: string; desc: string; steps: readonly string[] }[] = [
  {
    source: 'strong',
    name: 'Strong',
    desc: 'Ajustes → Exportar datos',
    steps: [
      'Abrí Strong y andá a tu Perfil → Ajustes (⚙).',
      'Tocá la opción para exportar los datos de Strong.',
      'Guardá el archivo CSV en el teléfono (o en Drive).',
    ],
  },
  {
    source: 'hevy',
    name: 'Hevy',
    desc: 'Perfil → Exportar entrenamientos',
    steps: [
      'Abrí Hevy y andá a tu Perfil → Ajustes (⚙).',
      'Entrá en "Exportar e importar datos" y tocá "Exportar datos".',
      'Elegí exportar tus entrenamientos y guardá el archivo CSV en el teléfono (o en Drive).',
    ],
  },
];

interface SourceStepProps {
  busy: boolean;
  error: string | null;
  onChoose: (source: ImportSource) => void;
}

/** Paso 1 (igual a v0): origen, zona punteada para elegir el CSV; abajo, cómo exportar. */
export function SourceStep({ busy, error, onChoose }: SourceStepProps) {
  const { colors } = useTheme();
  const [source, setSource] = useState<ImportSource>('strong');
  const current = SOURCES.find((s) => s.source === source) ?? SOURCES[0]!;
  return (
    <View style={styles.container}>
      <View>
        <SectionTitle>Origen</SectionTitle>
        <View style={styles.sources} accessibilityRole="radiogroup" accessibilityLabel="App de origen">
          {SOURCES.map(({ source: id, name, desc }) => {
            const active = id === source;
            return (
              <Pressable
                key={id}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => setSource(id)}
                style={[styles.sourceOption, { backgroundColor: colors.surface, borderColor: active ? colors.primary : 'transparent' }]}
              >
                <Text style={[styles.name, { color: colors.text }]}>{name}</Text>
                <Text style={[styles.desc, { color: colors.textMuted }]}>{desc}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Elegí tu archivo CSV"
        accessibilityState={{ disabled: busy, busy }}
        disabled={busy}
        onPress={() => onChoose(source)}
        style={({ pressed }) => [
          styles.dropZone,
          { borderColor: colors.border, backgroundColor: pressed ? colors.primaryMuted : `${colors.surface}80`, opacity: busy ? 0.6 : 1 },
        ]}
      >
        <View style={[styles.iconBox, { backgroundColor: colors.primaryMuted }]}>
          {busy ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Ionicons name="cloud-upload-outline" size={28} color={colors.primaryStrong} />
          )}
        </View>
        <View style={styles.dropTexts}>
          <Text style={[styles.dropTitle, { color: colors.text }]}>Elegí tu archivo CSV</Text>
          <Text style={[styles.desc2, { color: colors.textMuted }]}>Tocá para buscarlo en tu teléfono</Text>
        </View>
      </Pressable>

      {error && (
        <Text style={[styles.desc2, { color: colors.danger }]} accessibilityLiveRegion="polite">
          {error}
        </Text>
      )}

      {/* Secundario (no está en v0, se conserva): cómo exportar y aviso de que no se pisa nada. */}
      <Card>
        <Text style={[styles.label, { color: colors.text }]}>Cómo exportar desde {current.name}</Text>
        {current.steps.map((step, i) => (
          <View key={i} style={styles.stepRow}>
            <View style={[styles.num, { backgroundColor: colors.surfaceMuted }]}>
              <Text mono style={[styles.numText, { color: colors.textMuted }]}>
                {i + 1}
              </Text>
            </View>
            <Text style={[styles.desc2, styles.stepText, { color: colors.text }]}>{step}</Text>
          </View>
        ))}
      </Card>
      <Text style={[styles.hint, { color: colors.textMuted }]}>
        No se borra ni se modifica nada de lo que ya tenés: solo se agregan sesiones nuevas. Antes de guardar vas a ver un resumen.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  /** space-y-5 de v0. */
  container: { gap: 20 },
  name: { fontSize: fontSize.md, fontWeight: '700' },
  desc: { fontSize: fontSize.xs },
  desc2: { fontSize: fontSize.sm },
  hint: { fontSize: fontSize.xs },
  label: { fontSize: fontSize.md, fontWeight: '700' },
  sources: { flexDirection: 'row', gap: spacing.sm },
  sourceOption: { flex: 1, borderRadius: radius.lg, borderWidth: 2, padding: spacing.md, gap: 2 },
  dropZone: {
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: 'dashed',
    paddingHorizontal: spacing.xl,
    paddingVertical: 40,
  },
  dropTexts: { alignItems: 'center' },
  dropTitle: { fontSize: fontSize.md, fontWeight: '600', textAlign: 'center' },
  iconBox: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  num: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  numText: { fontSize: 11, fontWeight: '700' },
  stepText: { flex: 1 },
});
