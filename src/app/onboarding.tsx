import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { TextField } from '../components/ui/TextField';
import { MAX_BODY_WEIGHT_KG, MIN_BODY_WEIGHT_KG } from '../db/repositories/BodyWeightRepository';
import { useProfileStore } from '../store/useProfileStore';
import { fontSize, radius, spacing, useTheme } from '../theme/theme';
import {
  EXPERIENCE_LEVELS,
  SEXES,
  WEIGHT_UNITS,
  type ExperienceLevel,
  type Sex,
  type WeightUnit,
} from '../types/types';
import { parseNumericInput } from '../utils/format';
import { EXPERIENCE_LABELS, SEX_LABELS, WEIGHT_UNIT_LABELS } from '../utils/labels';
import { fromDisplayWeight } from '../utils/units';
import { Text } from '../components/ui/Text';

const STEPS = ['unit', 'sex', 'experience', 'weight'] as const;
type Step = (typeof STEPS)[number];

/**
 * Onboarding corto y salteable. Lo que se carga acá sirve para estimar el peso inicial de los
 * ejercicios nuevos; todo se puede cambiar después en Ajustes.
 */
export default function OnboardingScreen() {
  const { colors } = useTheme();
  const completeOnboarding = useProfileStore((s) => s.completeOnboarding);
  const error = useProfileStore((s) => s.error);

  const [stepIndex, setStepIndex] = useState(0);
  const [unit, setUnit] = useState<WeightUnit>('kg');
  const [sex, setSex] = useState<Sex | null>(null);
  const [experience, setExperience] = useState<ExperienceLevel | null>(null);
  const [weightText, setWeightText] = useState('');
  const [saving, setSaving] = useState(false);

  const step: Step = STEPS[stepIndex] ?? 'unit';
  const isLast = stepIndex === STEPS.length - 1;

  const parsedWeight = parseNumericInput(weightText, { decimals: true });
  const weightKg = parsedWeight === null ? null : fromDisplayWeight(parsedWeight, unit);
  const weightValid = weightKg !== null && weightKg >= MIN_BODY_WEIGHT_KG && weightKg <= MAX_BODY_WEIGHT_KG;
  const weightError = weightText.length > 0 && !weightValid ? 'Revisá el peso ingresado.' : null;

  const finish = async (skipped: boolean) => {
    setSaving(true);
    try {
      // Al terminar, el guard del layout saca esta pantalla y muestra la app.
      await (skipped
        ? completeOnboarding({})
        : completeOnboarding({ weightUnit: unit, sex, experience }, weightValid ? weightKg : null));
    } catch {
      // El error queda en el store y se muestra abajo.
    } finally {
      setSaving(false);
    }
  };

  const next = () => (isLast ? void finish(false) : setStepIndex(stepIndex + 1));

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.topBar}>
          <View style={styles.dots} accessibilityLabel={`Paso ${stepIndex + 1} de ${STEPS.length}`}>
            {STEPS.map((s, i) => (
              <View
                key={s}
                style={[styles.dot, { backgroundColor: i <= stepIndex ? colors.primary : colors.border }]}
              />
            ))}
          </View>
          <Pressable accessibilityRole="button" hitSlop={10} disabled={saving} onPress={() => void finish(true)}>
            <Text style={[styles.skip, { color: colors.textMuted }]}>Saltar</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {step === 'unit' && (
            <>
              <View style={[styles.logo, { backgroundColor: colors.primary }]}>
                <Ionicons name="barbell" size={36} color={colors.primaryText} />
              </View>
              <Text style={[styles.title, { color: colors.text }]}>Te damos la bienvenida a Overload Fit</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                Cuatro preguntas rápidas para ajustar la app a vos. ¿En qué unidad cargás los pesos?
              </Text>
              {WEIGHT_UNITS.map((u) => (
                <Option key={u} title={WEIGHT_UNIT_LABELS[u]} selected={unit === u} onPress={() => setUnit(u)} />
              ))}
            </>
          )}

          {step === 'sex' && (
            <>
              <Text style={[styles.title, { color: colors.text }]}>¿Cuál es tu sexo?</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                Lo usamos solo para estimar con qué peso empezar cada ejercicio.
              </Text>
              {SEXES.map((s) => (
                <Option key={s} title={SEX_LABELS[s]} selected={sex === s} onPress={() => setSex(s)} />
              ))}
              <Option title="Prefiero no decirlo" selected={sex === null} onPress={() => setSex(null)} />
            </>
          )}

          {step === 'experience' && (
            <>
              <Text style={[styles.title, { color: colors.text }]}>¿Cuánta experiencia tenés?</Text>
              {EXPERIENCE_LEVELS.map((level) => (
                <Option
                  key={level}
                  title={EXPERIENCE_LABELS[level].title}
                  description={EXPERIENCE_LABELS[level].description}
                  selected={experience === level}
                  onPress={() => setExperience(level)}
                />
              ))}
            </>
          )}

          {step === 'weight' && (
            <>
              <Text style={[styles.title, { color: colors.text }]}>¿Cuánto pesás?</Text>
              <Text style={[styles.subtitle, { color: colors.textMuted }]}>
                Opcional. Queda como tu primer registro de peso corporal.
              </Text>
              <TextField
                label={`Peso (${unit})`}
                value={weightText}
                onChangeText={setWeightText}
                keyboardType="decimal-pad"
                maxLength={6}
                error={weightError}
              />
            </>
          )}

          {error && <Text style={[styles.subtitle, { color: colors.danger }]}>{error}</Text>}
        </ScrollView>

        <View style={styles.actions}>
          {stepIndex > 0 && (
            <Button
              title="Atrás"
              variant="secondary"
              disabled={saving}
              onPress={() => setStepIndex(stepIndex - 1)}
              style={styles.flex}
            />
          )}
          <Button
            title={isLast ? 'Empezar' : 'Siguiente'}
            size="lg"
            loading={saving}
            disabled={step === 'weight' && weightError !== null}
            onPress={next}
            style={styles.flex}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Option({
  title,
  description,
  selected,
  onPress,
}: {
  title: string;
  description?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Card onPress={onPress} highlighted={selected} accessibilityLabel={title}>
      <View style={styles.optionRow}>
        <View style={styles.flex}>
          <Text style={[styles.optionTitle, { color: colors.text }]}>{title}</Text>
          {description && <Text style={[styles.subtitle, { color: colors.textMuted }]}>{description}</Text>}
        </View>
        <View
          style={[
            styles.radio,
            { borderColor: selected ? colors.primary : colors.border, backgroundColor: selected ? colors.primary : 'transparent' },
          ]}
        >
          {selected && <Ionicons name="checkmark" size={16} color={colors.primaryText} />}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  logo: { width: 64, height: 64, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: spacing.xs },
  dot: { width: 28, height: 6, borderRadius: radius.pill },
  skip: { fontSize: fontSize.md, fontWeight: '600', paddingVertical: spacing.sm },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { fontSize: fontSize.xxl, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { fontSize: fontSize.md },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  optionTitle: { fontSize: fontSize.md, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: spacing.sm, padding: spacing.lg },
});
