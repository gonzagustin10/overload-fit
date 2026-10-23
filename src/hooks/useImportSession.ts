import { useCallback, useMemo, useRef, useState } from 'react';

import { getRepositories } from '../db/repositories';
import { ImportFileError, pickCsvFile } from '../services/importFile';
import { runImport, type ImportChoice, type ImportProgress, type ImportSummary } from '../services/importService';
import { toErrorMessage } from '../store/storeUtils';
import { requireUserId } from '../store/useAuthStore';
import { useExerciseStore } from '../store/useExerciseStore';
import { useHistoryStore } from '../store/useHistoryStore';
import { useProfileStore } from '../store/useProfileStore';
import { useSyncStore } from '../store/useSyncStore';
import type { Exercise, WeightUnit } from '../types/types';
import { analyzeImport, type ImportAnalysis } from '../utils/import/analyzeImport';
import { createExerciseMatcher } from '../utils/import/exerciseMatcher';
import { parseExport } from '../utils/import/parseExport';
import { ImportFormatError, type ImportSource } from '../utils/import/types';

export type ImportStage = 'source' | 'preview' | 'resolve' | 'running' | 'done';

interface LoadedFile {
  name: string;
  text: string;
  source: ImportSource;
  /** Lo que ya estaba cuando se eligió el archivo. */
  catalog: Exercise[];
  existingStartsMs: number[];
}

/**
 * Orquesta la importación: elegir app y archivo → vista previa → resolver ejercicios → importar.
 * La lógica pesada está en utils/import y services/importService; esto solo lleva el estado de la pantalla.
 */
export function useImportSession() {
  const profileUnit = useProfileStore((s) => s.profile.weightUnit);
  const [stage, setStage] = useState<ImportStage>('source');
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [fileUnit, setFileUnit] = useState<WeightUnit>(profileUnit);
  const [choices, setChoices] = useState<Record<string, ImportChoice>>({});
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [summary, setSummary] = useState<ImportSummary | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelled = useRef(false);

  // Se vuelve a analizar al cambiar la unidad del archivo (solo cambia los pesos).
  const parsedResult = useMemo((): { analysis: ImportAnalysis } | { error: string } | null => {
    if (!file) return null;
    try {
      const parsed = parseExport(file.text, { weightUnit: fileUnit }, file.source);
      return { analysis: analyzeImport(parsed, createExerciseMatcher(file.catalog), file.existingStartsMs) };
    } catch (e) {
      return { error: e instanceof ImportFormatError ? e.message : toErrorMessage(e) };
    }
  }, [file, fileUnit]);
  const analysis = parsedResult && 'analysis' in parsedResult ? parsedResult.analysis : null;

  /** Elige el archivo de la app indicada. Si es válido pasa a la vista previa. */
  const chooseFile = useCallback(
    async (source: ImportSource) => {
      setBusy(true);
      setError(null);
      try {
        const picked = await pickCsvFile();
        if (!picked) return;
        const userId = requireUserId();
        const repos = await getRepositories();
        const [catalog, starts] = await Promise.all([repos.exercises.getAll(userId), repos.workouts.getWorkoutStartTimes(userId)]);
        const loaded: LoadedFile = {
          ...picked,
          source,
          catalog,
          existingStartsMs: starts.map((iso) => Date.parse(iso)),
        };
        // Se valida ya, para mostrar el error en esta pantalla y no en la vista previa.
        parseExport(loaded.text, { weightUnit: fileUnit }, source);
        setChoices({});
        setFileUnit(profileUnit);
        setFile(loaded);
        setStage('preview');
      } catch (e) {
        setError(e instanceof ImportFormatError || e instanceof ImportFileError ? e.message : toErrorMessage(e));
      } finally {
        setBusy(false);
      }
    },
    [fileUnit, profileUnit],
  );

  const setChoice = useCallback((name: string, choice: ImportChoice | null) => {
    setChoices((current) => {
      const next = { ...current };
      if (choice) next[name] = choice;
      else delete next[name];
      return next;
    });
  }, []);

  const start = useCallback(async () => {
    if (!analysis) return;
    cancelled.current = false;
    setStage('running');
    setProgress({ workoutsDone: 0, workoutsTotal: analysis.workouts.length });
    setError(null);
    try {
      const repos = await getRepositories();
      const result = await runImport({
        repos,
        userId: requireUserId(),
        analysis,
        choices,
        onProgress: setProgress,
        isCancelled: () => cancelled.current,
      });
      setSummary(result);
      // Lo importado aparece en el historial, las rachas y los ejercicios propios; y se sube al sincronizar.
      void useHistoryStore.getState().refresh();
      void useExerciseStore.getState().loadCatalog();
      void useSyncStore.getState().syncNow();
      setStage('done');
    } catch (e) {
      setError(toErrorMessage(e));
      setStage('preview');
    }
  }, [analysis, choices]);

  const cancel = useCallback(() => {
    cancelled.current = true;
  }, []);

  const reset = useCallback(() => {
    setFile(null);
    setChoices({});
    setSummary(null);
    setProgress(null);
    setError(null);
    setStage('source');
  }, []);

  return {
    stage,
    setStage,
    file,
    analysis,
    analysisError: parsedResult && 'error' in parsedResult ? parsedResult.error : null,
    fileUnit,
    setFileUnit,
    choices,
    setChoice,
    progress,
    summary,
    busy,
    error,
    chooseFile,
    start,
    cancel,
    reset,
  };
}
