import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { useImportSession } from '../../hooks/useImportSession';
import { useExerciseStore } from '../../store/useExerciseStore';
import { spacing } from '../../theme/theme';
import { StateView } from '../ui/StateView';
import { PreviewStep } from './PreviewStep';
import { ResolveStep } from './ResolveStep';
import { DoneStep, ProgressStep } from './ResultStep';
import { SourceStep } from './SourceStep';

/** Importar el historial desde un CSV de Hevy o Strong. */
export function ImportFlow() {
  const session = useImportSession();
  const { stage, analysis, file } = session;

  useEffect(() => {
    // Para mostrar los nombres de los ejercicios elegidos.
    void useExerciseStore.getState().loadCatalog();
  }, []);

  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {stage === 'source' && <SourceStep busy={session.busy} error={session.error} onChoose={(source) => void session.chooseFile(source)} />}

      {(stage === 'preview' || stage === 'resolve') && !analysis && (
        <StateView
          icon="alert-circle-outline"
          title="No se pudo leer el archivo"
          message={session.analysisError ?? undefined}
          actionLabel="Elegir otro archivo"
          onAction={session.reset}
        />
      )}

      {stage === 'preview' && analysis && file && (
        <PreviewStep
          fileName={file.name}
          analysis={analysis}
          fileUnit={session.fileUnit}
          onUnitChange={session.setFileUnit}
          error={session.error}
          onResolve={() => session.setStage('resolve')}
          onImport={() => void session.start()}
          onBack={session.reset}
        />
      )}

      {stage === 'resolve' && analysis && (
        <ResolveStep
          unmatched={analysis.unmatched}
          choices={session.choices}
          onChoose={session.setChoice}
          onImport={() => void session.start()}
          onBack={() => session.setStage('preview')}
        />
      )}

      {stage === 'running' && <ProgressStep progress={session.progress} onCancel={session.cancel} />}

      {stage === 'done' && session.summary && (
        <DoneStep summary={session.summary} onViewHistory={() => router.replace('/history')} onRestart={session.reset} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
});
