import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useUnsavedChangesGuard } from '../../hooks/useUnsavedChangesGuard';
import { useExerciseStore } from '../../store/useExerciseStore';
import { getDraftValidationError, isDraftDirty, useRoutineStore } from '../../store/useRoutineStore';
import { fontSize, radius, spacing, useTheme } from '../../theme/theme';
import type { UUID } from '../../types/types';
import { getFriendlyErrorMessage } from '../../utils/errorMapper';
import type { PlanAdaptation } from '../../utils/planBuilder';
import { ScreenHeader } from '../ui/ScreenHeader';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { LoadingView, StateView } from '../ui/StateView';
import { DaysStep } from './DaysStep';
import { PlanAdaptationNotice } from './PlanAdaptationNotice';
import { PlanStep } from './PlanStep';
import { StructureStep, type StructureSelection } from './StructureStep';
import { Text } from '../ui/Text';

type WizardProps = { mode: 'new'; initialPlanId?: string } | { mode: 'edit'; splitId: UUID };
type Step = 'structure' | 'plan' | 'days';

/**
 * Asistente de 2 pasos para crear o editar una rutina.
 * El borrador vive en useRoutineStore y se descarta al salir sin guardar.
 */
export function RoutineWizard(props: WizardProps) {
  const { colors } = useTheme();
  const draft = useRoutineStore((s) => s.routineDraft);
  const isSaving = useRoutineStore((s) => s.isLoading);
  const baseline = useRoutineStore((s) => s.draftBaseline);

  const [step, setStep] = useState<Step>(props.mode === 'edit' ? 'days' : 'structure');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  /** Qué se cambió al adaptar un plan al equipamiento (se muestra en el Paso 2). */
  const [planAdaptations, setPlanAdaptations] = useState<PlanAdaptation[]>([]);

  const editSplitId = props.mode === 'edit' ? props.splitId : null;
  const initialPlanId = props.mode === 'new' ? props.initialPlanId : undefined;
  /** Mientras se arma el borrador del plan preseleccionado (llegó desde la lista de planes). */
  const [preloadingPlan, setPreloadingPlan] = useState(initialPlanId !== undefined);
  const guard = useUnsavedChangesGuard(isDraftDirty(draft, baseline));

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
        setLoadError(getFriendlyErrorMessage(error));
      }
    })();
  }, [editSplitId]);

  useEffect(() => {
    if (!initialPlanId) return;
    let cancelled = false;
    (async () => {
      try {
        const adaptations = await useRoutineStore.getState().startRoutineDraftFromPlan(initialPlanId);
        if (cancelled) return;
        setPlanAdaptations(adaptations);
        setStep('days');
      } catch {
        // Si el plan no se puede armar, se cae al selector de planes (que muestra el error al reintentar).
        if (!cancelled) setStep('plan');
      } finally {
        if (!cancelled) setPreloadingPlan(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialPlanId]);

  const handleContinue = ({ template, name, customDayNames }: StructureSelection) => {
    const store = useRoutineStore.getState();
    const current = store.routineDraft;
    // Si vuelve atrás sin cambiar la estructura, se conserva lo cargado en el Paso 2.
    const sameStructure =
      current?.template === template && (template !== 'custom' || current.days.length === customDayNames.length);
    if (!sameStructure) {
      store.startRoutineDraft(template, customDayNames);
      setPlanAdaptations([]);
    }
    store.updateDraftDetails({ name });
    // El nombre del Paso 1 no cuenta como cambio: el punto de partida es el borrador recién armado.
    if (!sameStructure) store.markDraftPristine();
    setStep('days');
  };

  const handleSelectPlan = async (planId: string): Promise<void> => {
    const adaptations = await useRoutineStore.getState().startRoutineDraftFromPlan(planId);
    setPlanAdaptations(adaptations);
    setStep('days');
  };

  const handleSave = async (): Promise<void> => {
    setSaveError(null);
    try {
      await useRoutineStore.getState().saveCurrentDraft();
      guard.leave();
    } catch (error) {
      setSaveError(getFriendlyErrorMessage(error));
      guard.keepEditing(); // el error se muestra en el pie del Paso 2
    }
  };

  const handleDiscard = () => {
    useRoutineStore.getState().discardDraft();
    guard.leave();
  };

  const unsavedDialog = (
    <ConfirmDialog
      visible={guard.visible}
      title="¿Salir sin guardar?"
      message="Tenés cambios sin guardar en esta rutina."
      confirmLabel="Guardar rutina"
      extraLabel="Descartar cambios"
      cancelLabel="Continuar editando"
      loading={isSaving}
      onConfirm={() => void handleSave()}
      onExtra={handleDiscard}
      onCancel={guard.keepEditing}
    />
  );

  if (loadError) {
    return (
      <StateView
        icon="alert-circle-outline"
        title="No se pudo abrir la rutina"
        message={loadError}
        actionLabel="Volver"
        onAction={() => router.back()}
      />
    );
  }

  if (preloadingPlan) return <LoadingView label="Armando tu plan…" />;

  if (step === 'plan') {
    return (
      <>
        <ScreenHeader title="Nueva rutina" large={false} back={() => setStep('structure')} />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <StepIndicator current={1} />
          <PlanStep onSelect={handleSelectPlan} onBack={() => setStep('structure')} />
        </ScrollView>
        {unsavedDialog}
      </>
    );
  }

  if (step === 'structure') {
    return (
      <>
        <ScreenHeader title="Nueva rutina" large={false} back />
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <StepIndicator current={1} />
          <StructureStep
            initial={
              draft
                ? {
                    template: draft.template,
                    name: draft.name,
                    dayCount: draft.days.length,
                  }
                : undefined
            }
            onContinue={handleContinue}
            onPickPlan={props.mode === 'new' ? () => setStep('plan') : undefined}
          />
        </ScrollView>
        {unsavedDialog}
      </>
    );
  }

  if (!draft) return <LoadingView label="Abriendo rutina…" />;

  const validationError = getDraftValidationError(draft);

  const canSave = validationError === null && !isSaving;
  const feedback = saveError ?? validationError;

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScreenHeader
        title={props.mode === 'edit' ? 'Editar rutina' : 'Nueva rutina'}
        large={false}
        back={props.mode === 'new' ? () => setStep('structure') : true}
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Guardar"
            accessibilityState={{ disabled: !canSave, busy: isSaving }}
            disabled={!canSave}
            onPress={handleSave}
            style={({ pressed }) => [styles.saveAction, pressed && { opacity: 0.6 }, !canSave && { opacity: 0.5 }]}
          >
            {isSaving ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={[styles.saveText, { color: colors.primary }]}>Guardar</Text>
            )}
          </Pressable>
        }
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {props.mode === 'new' && <StepIndicator current={2} />}
        <PlanAdaptationNotice adaptations={planAdaptations} />
        {feedback && (
          <Text style={[styles.caption, { color: saveError ? colors.danger : colors.textMuted }]}>{feedback}</Text>
        )}
        <DaysStep draft={draft} />
      </ScrollView>
      {unsavedDialog}
    </KeyboardAvoidingView>
  );
}

function StepIndicator({ current }: { current: 1 | 2 }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stepWrap}>
      <View style={styles.stepBars}>
        {[1, 2].map((n) => (
          <View
            key={n}
            style={[
              styles.stepBar,
              {
                backgroundColor: n <= current ? colors.primary : colors.surfaceMuted,
              },
            ]}
          />
        ))}
      </View>
      <Text style={[styles.step, { color: colors.primary }]}>
        Paso {current} de 2 · {current === 1 ? 'Estructura' : 'Ejercicios por día'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  step: {
    fontSize: fontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  stepWrap: { gap: spacing.sm },
  stepBars: { flexDirection: 'row', gap: spacing.xs },
  stepBar: { flex: 1, height: 4, borderRadius: radius.pill },
  caption: { fontSize: fontSize.sm },
  saveAction: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.sm },
  saveText: { fontSize: fontSize.sm, fontWeight: '700' },
});
