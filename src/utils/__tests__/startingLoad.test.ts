import { SEED_EXERCISES } from '../../db/seedExercises';
import { getStartingLoadCoefficient } from '../../data/startingLoadCoefficients';
import type { ProgressionSuggestion } from '../../types/types';
import { applyStartingLoad, estimateStartingLoad, type StartingLoadProfile } from '../startingLoad';
import { defaultIncrementForUnit, toDisplayWeight } from '../units';

const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const BANCA = id(1);
const VUELOS = id(15);
const SENTADILLA = id(27);
const DOMINADAS = id(8);

const profile = (overrides: Partial<StartingLoadProfile> = {}): StartingLoadProfile => ({
  sex: 'male',
  experience: 'intermediate',
  bodyWeightKg: 80,
  weightUnit: 'kg',
  ...overrides,
});

const banca = { exerciseId: BANCA, equipment: 'barbell' as const, repRangeMax: 8, incrementKg: 2.5 };

/**
 * Casos de referencia calculados a mano (ver estimateStartingLoad):
 * 1RM = coeficiente × peso corporal; peso = 1RM / (1 + (repsMáx + reserva) / 30), redondeado
 * hacia abajo al paso de carga.
 */
describe('estimateStartingLoad', () => {
  it('intermedio: banca 1,0 × 80 kg = 80 de 1RM → 10 reps → 60 kg', () => {
    expect(estimateStartingLoad(banca, profile())).toEqual({
      kind: 'weight',
      weightKg: 60,
      assumedBodyWeight: false,
      atMinimum: false,
    });
  });

  it('principiante: 0,75 × 80 = 60 de 1RM → 11 reps → 43,9 → 42,5 kg', () => {
    expect(estimateStartingLoad(banca, profile({ experience: 'beginner' }))).toMatchObject({ weightKg: 42.5 });
  });

  it('nunca entrenó y queda por debajo de la barra: sugiere la barra vacía', () => {
    // Mujer, sin peso registrado (62 kg): 0,4 × 0,75 × 62 = 18,6 → 13,6 → 12,5 < 20.
    expect(estimateStartingLoad(banca, profile({ sex: 'female', experience: 'never', bodyWeightKg: null }))).toEqual({
      kind: 'weight',
      weightKg: 20,
      assumedBodyWeight: true,
      atMinimum: true,
    });
  });

  it('mancuernas livianas: nunca sugiere 0, como mínimo un paso', () => {
    // 0,08 × 80 = 6,4 → 18 reps → 4 kg → 2,5 kg (un paso).
    const load = estimateStartingLoad(
      { exerciseId: VUELOS, equipment: 'dumbbell', repRangeMax: 15, incrementKg: 2.5 },
      profile({ experience: 'beginner' }),
    );
    expect(load).toMatchObject({ weightKg: 2.5 });
  });

  it('en lb redondea a pasos de 5 lb', () => {
    // 1,35 × 100 = 135 kg → 8 reps → 106,6 kg = 235 lb → 230 lb.
    const load = estimateStartingLoad(
      { exerciseId: SENTADILLA, equipment: 'barbell', repRangeMax: 6, incrementKg: defaultIncrementForUnit(2.5, 'lb') },
      profile({ bodyWeightKg: 100, weightUnit: 'lb' }),
    );
    expect(load.kind === 'weight' && toDisplayWeight(load.weightKg, 'lb')).toBe(230);
  });

  it('acota el peso corporal en los extremos', () => {
    expect(estimateStartingLoad(banca, profile({ bodyWeightKg: 150 }))).toEqual(
      estimateStartingLoad(banca, profile({ bodyWeightKg: 120 })),
    );
  });

  it('nunca inventa un peso', () => {
    expect(estimateStartingLoad({ ...banca, exerciseId: DOMINADAS, equipment: 'bodyweight' }, profile())).toEqual({
      kind: 'no_weight',
      reason: 'bodyweight_exercise',
    });
    expect(estimateStartingLoad({ ...banca, exerciseId: 'propio' }, profile())).toEqual({
      kind: 'no_weight',
      reason: 'no_coefficient',
    });
    expect(estimateStartingLoad(banca, profile({ sex: null }))).toEqual({ kind: 'no_weight', reason: 'missing_profile' });
    expect(estimateStartingLoad(banca, profile({ experience: null }))).toEqual({
      kind: 'no_weight',
      reason: 'missing_profile',
    });
  });

  it('todos los ejercicios con peso del catálogo tienen coeficiente', () => {
    const missing = SEED_EXERCISES.filter((e) => e.equipment !== 'bodyweight' && !getStartingLoadCoefficient(e.id));
    expect(missing.map((e) => e.name)).toEqual([]);
  });
});

describe('applyStartingLoad', () => {
  const start: ProgressionSuggestion = {
    exerciseId: BANCA,
    action: 'start',
    previousWeightKg: null,
    suggestedWeightKg: null,
    sets: [
      { setNumber: 1, weightKg: null, targetReps: 6 },
      { setNumber: 2, weightKg: null, targetReps: 6 },
    ],
    message: '',
  };

  it('completa el peso de todas las series y marca la estimación', () => {
    const load = { kind: 'weight' as const, weightKg: 60, assumedBodyWeight: false, atMinimum: false };
    expect(applyStartingLoad(start, load)).toMatchObject({
      suggestedWeightKg: 60,
      sets: [{ weightKg: 60 }, { weightKg: 60 }],
      startingLoad: { assumedBodyWeight: false, atMinimum: false },
    });
  });

  it('sin estimación o con historial no cambia nada', () => {
    expect(applyStartingLoad(start, { kind: 'no_weight', reason: 'missing_profile' })).toBe(start);
    const progress = { ...start, action: 'increase_reps' as const };
    expect(applyStartingLoad(progress, { kind: 'weight', weightKg: 60, assumedBodyWeight: false, atMinimum: false })).toBe(
      progress,
    );
  });
});
