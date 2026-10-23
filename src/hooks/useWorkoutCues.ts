import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Speech from 'expo-speech';
import { useEffect, useRef } from 'react';
import { Vibration } from 'react-native';

import { useProfileStore } from '../store/useProfileStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { createLogger } from '../utils/logger';
import { restEndCue, restStartCue } from '../utils/workoutCues';

const log = createLogger('workout');
const KEEP_AWAKE_TAG = 'workout-session';

const speak = (text: string) => {
  // Si había algo hablándose (p. ej. el inicio de un descanso muy corto), se reemplaza.
  void Speech.stop()
    .catch(() => undefined)
    .then(() => Speech.speak(text, { language: 'es', rate: 1.0 }));
};

/**
 * Lo que acompaña a la sesión mientras su pantalla está abierta, según los ajustes del dispositivo:
 * pantalla siempre encendida, vibración al terminar el descanso y avisos por voz.
 */
export function useWorkoutCues(active: boolean): void {
  const keepScreenOn = useSettingsStore((s) => s.keepScreenOn);
  const restVibration = useSettingsStore((s) => s.restVibration);
  const voiceCues = useSettingsStore((s) => s.voiceCues);
  const restEndsAt = useWorkoutStore((s) => s.restTimer.endsAt);
  const restCompletedAt = useWorkoutStore((s) => s.restCompletedAt);

  // Pantalla encendida mientras haya sesión.
  useEffect(() => {
    if (!active || !keepScreenOn) return;
    activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch((error: unknown) => log.warn('No se pudo mantener la pantalla:', error));
    return () => {
      deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => undefined);
    };
  }, [active, keepScreenOn]);

  // Inicio del descanso: endsAt cambia cada vez que arranca (o se suma tiempo, que no se anuncia).
  const lastEndsAt = useRef(restEndsAt);
  useEffect(() => {
    const previous = lastEndsAt.current;
    lastEndsAt.current = restEndsAt;
    if (!voiceCues || restEndsAt === null || previous !== null) return;
    speak(restStartCue(useWorkoutStore.getState().restTimer.totalSeconds));
  }, [restEndsAt, voiceCues]);

  // Fin del descanso (solo cuando termina solo, no al omitirlo).
  const lastCompletedAt = useRef(restCompletedAt);
  useEffect(() => {
    if (restCompletedAt === null || restCompletedAt === lastCompletedAt.current) return;
    lastCompletedAt.current = restCompletedAt;
    if (restVibration) Vibration.vibrate([0, 400, 200, 400]);
    if (voiceCues) {
      const exercises = useWorkoutStore.getState().activeWorkout?.exercises ?? [];
      speak(restEndCue(exercises, useProfileStore.getState().profile.weightUnit));
    }
  }, [restCompletedAt, restVibration, voiceCues]);

  // Al salir de la pantalla no se sigue hablando.
  useEffect(() => () => void Speech.stop().catch(() => undefined), []);
}
