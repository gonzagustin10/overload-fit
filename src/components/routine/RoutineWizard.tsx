import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useExerciseStore } from '../../store/useExerciseStore';
import { getDraftValidationError, useRoutineStore } from '../../store/useRoutineStore';
import { fontSize, spacing, useTheme } from '../../theme/theme';
import type { UUID } from '../../types/types';
import { Button } from '../ui/Button';
import { LoadingView, StateView } from '../ui/StateView';
import { DaysStep } from './DaysStep';
import { StructureStep, type StructureSelection } from './StructureStep';

type WizardProps = { mode: 'new' } | { mode: 'edit'; splitId: UUID };
type Step = 'structure' | 'days';

/**
 * Asistente de 2 pasos para crear o editar una rutina.
 * El borrador vive en useRoutineStore y se descarta al salir sin guardar.
 */
export function RoutineWizard(props: WizardProps) {
  const { colors } = useTheme();
  const draft = useRoutineStore((s) => s.routineDraft);
  const isSaving = useRoutineStore((s) => s.isLoading);

  const [step, setStep] = useState<Step>(props.mode === 'edit' ? 'days' : 'structure');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const editSplitId = props.mode === 'edit' ? props.splitId : null;

  useEffect(() => {
    void useExerciseStore.getState().loadCatalog();
    // Al salir sin guardar se descarta el borrador.
    return () => useRoutineStore.getState().discardDraft();
  }, []);

  useEffect(() => {
    if (!editSplitId) return;
    const routines = useRoutineStore.getState();
    (async () => {
      try {
        // Si se llegó por deep link, las rutinas todavía no están cargadas.
        if (!routines.allSplits.some((s) => s.id === editSplitId)) await routines.loadAllSplits();
        useRoutineStore.getState().editSplit(editSplitId);
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : 'No se pudo abrir la rutina.');
      }
    })();
  }, [editSplitId]);

  const handleContinue = ({ template, name, customDayNames }: StructureSelection) => {
    const store = useRoutineStore.getState();
    const current = store.routineDraft;
    // Si vuelve atrás sin cambiar la estructura, se conserva lo cargado en el Paso 2.
    const sameStructure =
      current?.template === template &&
      (template !== 'custom' || current.days.length === customDayNames.length);
    if (!sameStructure) store.startRoutineDraft(template, customDayNames);
    store.updateDraftDetails({ name });
    setStep('days');
  };

  const handleSave = async () => {
    setSaveError(null);
    try {
      await useRoutineStore.getState().saveCurrentDraft();
      router.back();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo guardar la rutina.');
    }
  };

  if (loadError) {
    return <StateView icon="alert-circle-outline" title="No se pudo abrir la rutina" message={loadError} actionLabel="Volver" onAction={() => router.back()} />;
  }

  if (step === 'structure') {
    return (
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <StepIndicator current={1} />
        <StructureStep
          initial={draft ? { template: draft.template, name: draft.name, dayCount: draft.days.length } : undefined}
          onContinue={handleContinue}
        />
      </ScrollView>
    );
  }

  if (!draft) return <LoadingView label="Abriendo rutina…" />;

  const validationError = getDraftValidationError(draft);

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {props.mode === 'new' && <StepIndicator current={2} />}
        <DaysStep draft={draft} />
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={[styles.footer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {(saveError ?? validationError) && (
          <Text style={[styles.caption, { color: saveError ? colors.danger : colors.textMuted }]}>
            {saveError ?? validationError}
          </Text>
        )}
        <View style={styles.footerActions}>
          {props.mode === 'new' && (
            <Button title="Atrás" variant="secondary" icon="arrow-back" onPress={() => setStep('structure')} />
          )}
          <Button
            title="Guardar rutina"
            icon="checkmark"
            style={styles.flex}
            loading={isSaving}
            disabled={validationError !== null}
            onPress={handleSave}
          />
        </View>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

function StepIndicator({ current }: { current: 1 | 2 }) {
  const { colors } = useTheme();
  return (
    <Text style={[styles.step, { color: colors.primary }]}>
      Paso {current} de 2 · {current === 1 ? 'Estructura' : 'Ejercicios por día'}
    </Text>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  step: { fontSize: fontSize.xs, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  caption: { fontSize: fontSize.sm },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  footerActions: { flexDirection: 'row', gap: spacing.sm },
});
