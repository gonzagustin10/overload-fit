import type { ISODateString, SetLog, UUID } from '../types/types';
import { getWorkingSets } from './progressiveOverload';
import { estimateOneRepMax } from './workoutMetrics';

/** Una serie efectiva con la sesión a la que pertenece. */
export interface RecordSet extends Pick<SetLog, 'setNumber' | 'weightKg' | 'reps' | 'isCompleted' | 'isWarmup'> {
  workoutLogId: UUID;
  startedAt: ISODateString;
  /** Agarre de la serie. Los récords se calculan por agarre (ver `filterByGrip`). Omitido = sin especificar. */
  grip?: SetLog['grip'];
  gripWidth?: SetLog['gripWidth'];
}

export interface SetRecord {
  weightKg: number;
  reps: number;
  workoutLogId: UUID;
  startedAt: ISODateString;
}

export interface PersonalRecords {
  /** Mayor peso levantado (a igual peso, la de más reps). null en ejercicios sin peso. */
  heaviest: SetRecord | null;
  /** Serie con el mejor 1RM estimado (Epley). */
  bestOneRepMax: (SetRecord & { oneRepMaxKg: number }) | null;
  /** Serie con más volumen (peso × reps). */
  bestSetVolume: (SetRecord & { volumeKg: number }) | null;
  /** Sesión con más volumen total en el ejercicio. */
  bestSessionVolume: { volumeKg: number; workoutLogId: UUID; startedAt: ISODateString } | null;
  /** Más repeticiones en una serie (lo que importa en ejercicios con peso corporal). */
  mostReps: SetRecord | null;
}

export const EMPTY_RECORDS: PersonalRecords = {
  heaviest: null,
  bestOneRepMax: null,
  bestSetVolume: null,
  bestSessionVolume: null,
  mostReps: null,
};

const round1 = (value: number): number => Math.round(value * 10) / 10;

const toRecord = (s: RecordSet): SetRecord => ({
  weightKg: s.weightKg,
  reps: s.reps,
  workoutLogId: s.workoutLogId,
  startedAt: s.startedAt,
});

/** Récords sobre las series efectivas (completadas y sin calentamiento). */
export function computePersonalRecords(sets: readonly RecordSet[]): PersonalRecords {
  const working = getWorkingSets(sets).filter((s) => s.reps > 0);
  const records: PersonalRecords = { ...EMPTY_RECORDS };
  const volumeBySession = new Map<UUID, { volumeKg: number; startedAt: ISODateString }>();

  for (const set of working) {
    if (set.weightKg > 0) {
      const { heaviest } = records;
      if (!heaviest || set.weightKg > heaviest.weightKg || (set.weightKg === heaviest.weightKg && set.reps > heaviest.reps)) {
        records.heaviest = toRecord(set);
      }

      const oneRepMaxKg = estimateOneRepMax(set.weightKg, set.reps);
      if (oneRepMaxKg !== null && oneRepMaxKg > (records.bestOneRepMax?.oneRepMaxKg ?? 0)) {
        records.bestOneRepMax = { ...toRecord(set), oneRepMaxKg };
      }

      const volumeKg = round1(set.weightKg * set.reps);
      if (volumeKg > (records.bestSetVolume?.volumeKg ?? 0)) {
        records.bestSetVolume = { ...toRecord(set), volumeKg };
      }

      const session = volumeBySession.get(set.workoutLogId) ?? { volumeKg: 0, startedAt: set.startedAt };
      session.volumeKg += set.weightKg * set.reps;
      volumeBySession.set(set.workoutLogId, session);
    }

    const { mostReps } = records;
    if (!mostReps || set.reps > mostReps.reps || (set.reps === mostReps.reps && set.weightKg > mostReps.weightKg)) {
      records.mostReps = toRecord(set);
    }
  }

  for (const [workoutLogId, session] of volumeBySession) {
    const volumeKg = round1(session.volumeKg);
    if (volumeKg > (records.bestSessionVolume?.volumeKg ?? 0)) {
      records.bestSessionVolume = { volumeKg, workoutLogId, startedAt: session.startedAt };
    }
  }
  return records;
}

export type RecordKind = 'weight' | 'one_rep_max' | 'set_volume' | 'reps';

export const RECORD_LABELS: Readonly<Record<RecordKind, string>> = {
  weight: 'Mayor peso',
  one_rep_max: '1RM estimado',
  set_volume: 'Serie de más volumen',
  reps: 'Más repeticiones',
};

type PerformedSet = Pick<SetLog, 'weightKg' | 'reps'>;

/**
 * Qué récords supera una serie recién completada frente a la referencia (el historial más las
 * series anteriores de la sesión). Sin historial previo no hay récord: la primera vez no cuenta.
 * `reps` solo cuenta en ejercicios sin peso, donde es la única marca.
 */
export function findNewRecords(reference: PersonalRecords, set: PerformedSet): RecordKind[] {
  if (set.reps <= 0 || !reference.mostReps) return [];
  const kinds: RecordKind[] = [];

  if (set.weightKg > 0) {
    if (reference.heaviest && set.weightKg > reference.heaviest.weightKg) kinds.push('weight');
    const oneRepMax = estimateOneRepMax(set.weightKg, set.reps);
    if (reference.bestOneRepMax && oneRepMax !== null && oneRepMax > reference.bestOneRepMax.oneRepMaxKg) {
      kinds.push('one_rep_max');
    }
    if (reference.bestSetVolume && round1(set.weightKg * set.reps) > reference.bestSetVolume.volumeKg) {
      kinds.push('set_volume');
    }
  } else if (reference.heaviest === null && set.reps > reference.mostReps.reps) {
    kinds.push('reps');
  }
  return kinds;
}
