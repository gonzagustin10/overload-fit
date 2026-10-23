import { getStartingLoadCoefficient } from '../data/startingLoadCoefficients';
import type { Equipment, ExperienceLevel, ProgressionSuggestion, Sex, UUID, WeightUnit } from '../types/types';
import { LB_PER_KG } from './units';

/** Peso corporal que se asume si el usuario no registró el suyo. */
const ASSUMED_BODY_WEIGHT_KG: Readonly<Record<Sex, number>> = { male: 75, female: 62 };
/**
 * La fuerza no crece en proporción al peso corporal en los extremos: se acota para no sugerir
 * pesos desmedidos a personas muy livianas o muy pesadas.
 */
const BODY_WEIGHT_RANGE_KG: Readonly<Record<Sex, [number, number]>> = { male: [50, 120], female: [40, 100] };

/** Quien nunca entrenó arranca con 3/4 de lo de un principiante. */
const NEVER_TRAINED_FACTOR = 0.75;

/** Repeticiones que quedan "en reserva" en la primera sesión: mejor quedarse corto que pasarse. */
const REPS_IN_RESERVE: Readonly<Record<ExperienceLevel, number>> = {
  never: 3,
  beginner: 3,
  intermediate: 2,
  advanced: 2,
};

export type StartingLoad =
  | {
      kind: 'weight';
      weightKg: number;
      /** No había peso corporal registrado: se usó uno típico. */
      assumedBodyWeight: boolean;
      /** El cálculo dio menos que lo mínimo cargable (p. ej. la barra vacía). */
      atMinimum: boolean;
    }
  | { kind: 'no_weight'; reason: 'bodyweight_exercise' | 'no_coefficient' | 'missing_profile' };

export interface StartingLoadInput {
  exerciseId: UUID;
  equipment: Equipment;
  repRangeMax: number;
  /** Paso de carga del ejercicio en kg (el mismo que usa la progresión). */
  incrementKg: number;
}

export interface StartingLoadProfile {
  sex: Sex | null;
  experience: ExperienceLevel | null;
  /** Último peso corporal registrado. */
  bodyWeightKg: number | null;
  weightUnit: WeightUnit;
}

const clamp = (value: number, [min, max]: [number, number]) => Math.min(Math.max(value, min), max);

/**
 * Peso con el que empezar un ejercicio que nunca se hizo.
 *
 * 1RM esperado = coeficiente (según sexo y experiencia) × peso corporal. De ahí, el peso para
 * llegar al tope del rango de reps dejando algunas en reserva, con Epley invertida:
 * peso = 1RM / (1 + reps / 30). Se redondea HACIA ABAJO al paso de carga del ejercicio
 * (en la unidad del usuario) y nunca por debajo del mínimo cargable.
 */
export function estimateStartingLoad(input: StartingLoadInput, profile: StartingLoadProfile): StartingLoad {
  if (input.equipment === 'bodyweight') return { kind: 'no_weight', reason: 'bodyweight_exercise' };
  const coefficient = getStartingLoadCoefficient(input.exerciseId);
  if (!coefficient) return { kind: 'no_weight', reason: 'no_coefficient' };
  const { sex, experience } = profile;
  if (!sex || !experience) return { kind: 'no_weight', reason: 'missing_profile' };

  const bodyWeight = clamp(profile.bodyWeightKg ?? ASSUMED_BODY_WEIGHT_KG[sex], BODY_WEIGHT_RANGE_KG[sex]);
  const levels = coefficient[sex];
  const ratio =
    experience === 'never'
      ? levels.beginner * NEVER_TRAINED_FACTOR
      : experience === 'beginner'
        ? levels.beginner
        : levels.intermediate;

  const oneRepMax = ratio * bodyWeight;
  const reps = input.repRangeMax + REPS_IN_RESERVE[experience];
  const raw = oneRepMax / (1 + reps / 30);

  // Redondeo en la unidad del usuario: en lb los pasos son de placas en libras.
  const toUnit = profile.weightUnit === 'lb' ? LB_PER_KG : 1;
  const step = input.incrementKg * toUnit;
  const steps = Math.max(1, Math.floor((raw * toUnit) / step + 1e-9));
  const rounded = Math.round(((steps * step) / toUnit) * 100) / 100;

  const minimum = coefficient.minimumKg ?? 0;
  const atMinimum = rounded < minimum;
  return {
    kind: 'weight',
    weightKg: atMinimum ? minimum : rounded,
    assumedBodyWeight: profile.bodyWeightKg === null,
    atMinimum,
  };
}

/**
 * Completa una sugerencia "primera vez" con el peso estimado. Si no hay estimación (ejercicio con
 * peso corporal, ejercicio propio o perfil incompleto), la sugerencia queda igual.
 */
export function applyStartingLoad(suggestion: ProgressionSuggestion, load: StartingLoad): ProgressionSuggestion {
  if (suggestion.action !== 'start' || load.kind !== 'weight') return suggestion;
  return {
    ...suggestion,
    suggestedWeightKg: load.weightKg,
    sets: suggestion.sets.map((s) => ({ ...s, weightKg: load.weightKg })),
    startingLoad: { assumedBodyWeight: load.assumedBodyWeight, atMinimum: load.atMinimum },
  };
}
