import { router } from "expo-router";
import { useEffect } from "react";
import { ScrollView, StyleSheet, View } from "react-native";

import { useImportSession } from "../../hooks/useImportSession";
import { useExerciseStore } from "../../store/useExerciseStore";
import { fontSize, spacing, useTheme } from "../../theme/theme";
import { ScreenHeader } from "../ui/ScreenHeader";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { PreviewStep } from "./PreviewStep";
import { ResolveStep } from "./ResolveStep";
import { DoneStep, ProgressStep } from "./ResultStep";
import { SourceStep } from "./SourceStep";

const STEP_LABELS = ["Archivo", "Revisar", "Listo"] as const;
const STAGE_STEP: Record<string, number> = {
  source: 0,
  preview: 1,
  resolve: 1,
  running: 1,
  done: 2,
};

/** Indicador de pasos (Archivo, Revisar, Listo). */
function Steps({ current }: { current: number }) {
  const { colors } = useTheme();
  return (
    <View
      style={styles.steps}
      accessible
      accessibilityLabel={`Paso ${current + 1} de ${STEP_LABELS.length}: ${STEP_LABELS[current]}`}
    >
      {STEP_LABELS.map((label, i) => {
        const active = i <= current;
        return (
          <View
            key={label}
            style={[styles.step, i < STEP_LABELS.length - 1 && styles.stepGrow]}
          >
            <View
              style={[
                styles.stepDot,
                {
                  backgroundColor: active
                    ? colors.primary
                    : colors.surfaceMuted,
                },
              ]}
            >
              <Text
                mono
                style={[
                  styles.stepNumber,
                  { color: active ? colors.primaryText : colors.textMuted },
                ]}
              >
                {i + 1}
              </Text>
            </View>
            <Text
              style={[
                styles.stepLabel,
                { color: active ? colors.text : colors.textMuted },
              ]}
            >
              {label}
            </Text>
            {i < STEP_LABELS.length - 1 && (
              <View
                style={[styles.stepLine, { backgroundColor: colors.border }]}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

/** Importar el historial desde un CSV de Hevy o Strong. */
export function ImportFlow() {
  const session = useImportSession();
  const { stage, analysis, file } = session;

  useEffect(() => {
    // Para mostrar los nombres de los ejercicios elegidos.
    void useExerciseStore.getState().loadCatalog();
  }, []);

  return (
    <ScrollView
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <ScreenHeader
        title="Importar historial"
        subtitle="Traé tus entrenamientos desde otra app"
        back
      />
      <View style={styles.content}>
        <Steps current={STAGE_STEP[stage] ?? 0} />
        {stage === "source" && (
          <SourceStep
            busy={session.busy}
            error={session.error}
            onChoose={(source) => void session.chooseFile(source)}
          />
        )}

        {(stage === "preview" || stage === "resolve") && !analysis && (
          <StateView
            icon="alert-circle-outline"
            title="No se pudo leer el archivo"
            message={session.analysisError ?? undefined}
            actionLabel="Elegir otro archivo"
            onAction={session.reset}
          />
        )}

        {stage === "preview" && analysis && file && (
          <PreviewStep
            fileName={file.name}
            analysis={analysis}
            fileUnit={session.fileUnit}
            onUnitChange={session.setFileUnit}
            error={session.error}
            onResolve={() => session.setStage("resolve")}
            onImport={() => void session.start()}
            onBack={session.reset}
          />
        )}

        {stage === "resolve" && analysis && (
          <ResolveStep
            unmatched={analysis.unmatched}
            choices={session.choices}
            onChoose={session.setChoice}
            onImport={() => void session.start()}
            onBack={() => session.setStage("preview")}
          />
        )}

        {stage === "running" && (
          <ProgressStep progress={session.progress} onCancel={session.cancel} />
        )}

        {stage === "done" && session.summary && (
          <DoneStep
            summary={session.summary}
            onViewHistory={() => router.replace("/history")}
            onRestart={session.reset}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1, paddingBottom: spacing.xl },
  /** space-y-5 px-4 de v0. */
  content: { paddingHorizontal: spacing.lg, gap: 20 },
  steps: { flexDirection: "row", alignItems: "center" },
  step: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  stepGrow: { flex: 1 },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumber: { fontSize: 11, fontWeight: "700" },
  stepLabel: { fontSize: fontSize.xs, fontWeight: "600" },
  stepLine: { flex: 1, height: 1 },
});
