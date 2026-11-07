import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { SplitTemplateKey } from '../../types/types';
import { SPLIT_TEMPLATES } from '../../utils/splitTemplates';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Stepper } from '../ui/Stepper';
import { TextField } from '../ui/TextField';
import { Text } from '../ui/Text';

const TEMPLATE_ORDER: readonly SplitTemplateKey[] = [
  'upper_lower_4',
  'push_pull_legs_3',
  'push_pull_legs_6',
  'full_body_3',
  'custom',
];

export interface StructureSelection {
  template: SplitTemplateKey;
  name: string;
  /** Solo para 'custom'. */
  customDayNames: string[];
}

interface StructureStepProps {
  initial?: { template: SplitTemplateKey; name: string; dayCount: number };
  onContinue: (selection: StructureSelection) => void;
  /** Abre la lista de planes predefinidos (solo al crear una rutina nueva). */
  onPickPlan?: () => void;
}

/** Paso 1: plantilla base + nombre del split. */
export function StructureStep({ initial, onContinue, onPickPlan }: StructureStepProps) {
  const { colors } = useTheme();
  const [template, setTemplate] = useState<SplitTemplateKey>(initial?.template ?? 'upper_lower_4');
  const [name, setName] = useState(initial?.name ?? SPLIT_TEMPLATES.upper_lower_4.name);
  // Mientras el usuario no escriba un nombre propio, se usa el de la plantilla.
  const [nameEdited, setNameEdited] = useState(initial !== undefined);
  const [customDays, setCustomDays] = useState(initial?.template === 'custom' ? initial.dayCount : 3);

  const selectTemplate = (key: SplitTemplateKey) => {
    setTemplate(key);
    if (!nameEdited) setName(key === 'custom' ? 'Mi rutina' : SPLIT_TEMPLATES[key].name);
  };

  const trimmedName = name.trim();

  return (
    <View style={styles.container}>
      {onPickPlan && (
        <Card onPress={onPickPlan} accessibilityLabel="Empezar desde un plan predefinido">
          <View style={styles.row}>
            <View style={[styles.iconTile, { backgroundColor: colors.primaryMuted }]}>
              <Ionicons name="sparkles-outline" size={22} color={colors.primaryStrong} />
            </View>
            <View style={styles.planText}>
              <Text style={[styles.templateName, { color: colors.text }]}>Empezar desde un plan</Text>
              <Text style={[styles.caption, { color: colors.textMuted }]}>
                Rutinas ya armadas, adaptadas a tu equipamiento. Después las editás como quieras.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textMuted} />
          </View>
        </Card>
      )}

      <Text style={[styles.heading, { color: colors.text }]}>O elegí la estructura</Text>
      <Text style={[styles.caption, { color: colors.textMuted }]}>
        Se crean los días automáticamente. En el siguiente paso asignás los ejercicios.
      </Text>

      {TEMPLATE_ORDER.map((key) => {
        const t = SPLIT_TEMPLATES[key];
        const selected = key === template;
        return (
          <Card key={key} highlighted={selected} onPress={() => selectTemplate(key)} accessibilityLabel={t.name}>
            <View style={styles.row}>
              <Text style={[styles.templateName, { color: colors.text }]}>{t.name}</Text>
              {key !== 'custom' && <Badge label={`${t.daysPerWeek} días`} tone={selected ? 'primary' : 'neutral'} />}
            </View>
            <Text style={[styles.caption, { color: colors.textMuted }]}>{t.description}</Text>
            {key !== 'custom' && (
              <Text style={[styles.dayNames, { color: colors.textMuted, backgroundColor: colors.surfaceMuted }]}>{t.dayNames.join(' · ')}</Text>
            )}
            {key === 'custom' && selected && (
              <View style={styles.customDays}>
                <Stepper label="Días" value={customDays} min={1} max={7} onChange={setCustomDays} />
              </View>
            )}
          </Card>
        );
      })}

      <TextField
        label="Nombre del split"
        value={name}
        onChangeText={(text) => {
          setName(text);
          setNameEdited(true);
        }}
        placeholder="Ej. Torso / Pierna"
        maxLength={80}
        error={trimmedName.length === 0 ? 'El nombre no puede estar vacío.' : null}
      />

      <Button
        title="Continuar"
        icon="arrow-forward"
        size="lg"
        fullWidth
        disabled={trimmedName.length === 0}
        onPress={() =>
          onContinue({
            template,
            name: trimmedName,
            customDayNames: Array.from({ length: customDays }, (_, i) => `Día ${i + 1}`),
          })
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.md },
  heading: { fontSize: fontSize.xl, fontWeight: '700' },
  caption: { fontSize: fontSize.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  templateName: { flex: 1, fontSize: fontSize.md, fontWeight: '700' },
  planText: { flex: 1 },
  iconTile: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  dayNames: { fontSize: fontSize.xs, fontWeight: '600', borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, overflow: 'hidden', alignSelf: 'flex-start' },
  customDays: { alignItems: 'flex-start', marginTop: spacing.xs },
});
