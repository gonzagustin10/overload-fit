import { SEED_EXERCISES } from '../../db/seedExercises';
import { getStartingLoadCoefficient } from '../../data/startingLoadCoefficients';
import {
  computeRank,
  globalRank,
  muscleRanks,
  RANK_TIERS,
  rankChanges,
  targetSetFor,
  tierIndexForScore,
  type BestLift,
  type ExerciseRank,
} from '../rankings';
import { estimateOneRepMax } from '../workoutMetrics';

const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const BANCA = id(1); // hombre intermedio: 1,0 × peso corporal
const SENTADILLA = id(27); // hombre intermedio: 1,35 × peso corporal
const DOMINADAS = id(8); // peso corporal: sin coeficiente
const PRENSA = id(28);

const lift = (weightKg: number, reps: number): BestLift => ({ weightKg, reps, oneRepMaxKg: estimateOneRepMax(weightKg, reps) ?? 0 });
const rank = (exerciseId: string, best: BestLift, bodyWeightKg = 80, sex: 'male' | 'female' = 'male', incrementKg = 2.5) =>
  computeRank({ exerciseId, best, bodyWeightKg, sex, incrementKg });

describe('tierIndexForScore', () => {
  it('asigna el rango según el tramo, con el límite inferior incluido', () => {
    expect(tierIndexForScore(0)).toBe(0);
    expect(tierIndexForScore(0.449)).toBe(0);
    expect(tierIndexForScore(0.45)).toBe(1);
    expect(tierIndexForScore(0.99)).toBe(2);
    expect(tierIndexForScore(1)).toBe(3); // nivel intermedio = Oro
    expect(tierIndexForScore(1.9)).toBe(5);
    expect(tierIndexForScore(5)).toBe(RANK_TIERS.length - 1);
  });
});

describe('computeRank', () => {
  it('compara tu 1RM con el esperado de un intermedio, según peso corporal y sexo', () => {
    // 80 kg de peso corporal → un intermedio levanta 80 kg de 1RM en banca. 80 × 5 → 93,3 → puntaje 1,17.
    const result = rank(BANCA, lift(80, 5));
    expect(result).toMatchObject({ tierIndex: 3, oneRepMaxKg: 93.3 });
    expect(result?.score).toBeCloseTo(1.166, 2);
    expect(result?.bodyWeightRatio).toBeCloseTo(1.166, 2);
    expect(RANK_TIERS[result?.tierIndex ?? 0]?.label).toBe('Oro');
  });

  it('la misma marca vale distinto con otro peso corporal y otro sexo', () => {
    const heavier = rank(BANCA, lift(80, 5), 120);
    const lighter = rank(BANCA, lift(80, 5), 60);
    expect(heavier?.tierIndex).toBeLessThan(lighter?.tierIndex ?? 0);
    // Mujer de 60 kg: esperado = 0,6 × 60 = 36 kg. 60 × 5 → 70 kg de 1RM.
    expect(rank(BANCA, lift(60, 5), 60, 'female')?.score).toBeCloseTo(70 / 36, 2);
  });

  it('el avance es la posición dentro del rango y llega a 1 en el último', () => {
    // Piso de Oro (score 1,0) = 80 kg; techo (Platino, 1,3) = 104 kg de 1RM esperado en banca para 80 kg.
    expect(rank(BANCA, lift(80, 1))?.progress).toBeCloseTo(0, 5);
    expect(rank(BANCA, lift(92, 1))?.progress).toBeCloseTo(0.5, 5);
    const top = rank(BANCA, lift(200, 1));
    expect(top).toMatchObject({ tierIndex: RANK_TIERS.length - 1, progress: 1, next: null });
  });

  it('la serie objetivo mantiene las repeticiones y alcanza el siguiente rango', () => {
    const result = rank(BANCA, lift(80, 5));
    expect(result?.next?.tierIndex).toBe(4);
    // Platino pide 1,3 × 80 = 104 kg de 1RM → 5 reps: 104 / (1 + 5/30) = 89,14 → 90 kg.
    expect(result?.next?.requiredOneRepMaxKg).toBe(104);
    expect(result?.next?.targetSet).toEqual({ weightKg: 90, reps: 5 });
    expect(estimateOneRepMax(90, 5) ?? 0).toBeGreaterThanOrEqual(104);
  });

  it('con una sola repetición la serie objetivo es el 1RM pedido', () => {
    // 80 kg de 1RM = justo Oro; Platino pide 1,3 × 80 = 104 kg → 105 kg en pasos de 2,5.
    expect(rank(BANCA, lift(80, 1))?.next?.targetSet).toEqual({ weightKg: 105, reps: 1 });
  });

  it('no devuelve rango para ejercicios con peso corporal, propios o sin datos', () => {
    expect(rank(DOMINADAS, lift(10, 8))).toBeNull();
    expect(rank('propio-1', lift(50, 8))).toBeNull();
    expect(rank(BANCA, { weightKg: 0, reps: 8, oneRepMaxKg: 0 })).toBeNull();
    expect(computeRank({ exerciseId: BANCA, best: lift(80, 5), bodyWeightKg: 0, sex: 'male', incrementKg: 2.5 })).toBeNull();
  });

  it('todos los ejercicios con coeficiente se pueden rankear', () => {
    for (const e of SEED_EXERCISES) {
      const ranked = rank(e.id, lift(60, 8));
      expect(ranked !== null).toBe(getStartingLoadCoefficient(e.id) !== null);
    }
  });
});

describe('targetSetFor', () => {
  it('redondea hacia arriba al paso de carga y limita las repeticiones', () => {
    expect(targetSetFor(100, 8, 2.5)).toEqual({ weightKg: 80, reps: 8 }); // 100 / 1,267 = 78,9 → 80
    expect(targetSetFor(100, 25, 2.5)).toEqual({ weightKg: 72.5, reps: 12 }); // 12 reps: 71,4 → 72,5
    expect(targetSetFor(100, 5, 5)).toEqual({ weightKg: 90, reps: 5 }); // 85,7 → 90 en pasos de 5
  });
});

describe('rangos por músculo y general', () => {
  const exercises = new Map(SEED_EXERCISES.map((e) => [e.id, e]));
  const ranks = [
    rank(BANCA, lift(100, 5)),
    rank(id(2), lift(40, 8)), // press inclinado con mancuernas (pecho)
    rank(SENTADILLA, lift(80, 5)),
    rank(PRENSA, lift(100, 10)),
  ].filter((r): r is ExerciseRank => r !== null);

  it('el rango de un músculo es el de su mejor ejercicio', () => {
    const muscles = muscleRanks(ranks, exercises);
    expect(muscles.map((m) => m.muscleGroup).sort()).toEqual(['chest', 'quads']);
    const chest = muscles.find((m) => m.muscleGroup === 'chest');
    // Press inclinado con mancuernas: 40 × 8 → 50,7 kg sobre 28 esperados (1,81) le gana a la banca (1,46).
    expect(chest).toMatchObject({ exerciseId: id(2), rankedExercises: 2 });
    expect(chest?.score).toBe(Math.max(...ranks.filter((r) => exercises.get(r.exerciseId)?.muscleGroup === 'chest').map((r) => r.score)));
    expect(muscles[0]?.score ?? 0).toBeGreaterThanOrEqual(muscles[1]?.score ?? 0);
  });

  it('el rango general promedia los músculos con datos', () => {
    const muscles = muscleRanks(ranks, exercises);
    const general = globalRank(muscles);
    expect(general?.muscleCount).toBe(2);
    expect(general?.score).toBeCloseTo(((muscles[0]?.score ?? 0) + (muscles[1]?.score ?? 0)) / 2, 5);
    expect(globalRank([])).toBeNull();
  });
});

describe('rankChanges', () => {
  const context = { bodyWeightKg: 80, sex: 'male' as const, incrementKg: () => 2.5 };

  it('detecta los ejercicios que subieron de rango y los nuevos', () => {
    const before = new Map([[BANCA, lift(70, 5)]]); // 81,7 → puntaje 1,02 (Oro)
    const after = new Map([
      [BANCA, lift(90, 5)], // 105 → 1,31 (Platino)
      [SENTADILLA, lift(100, 5)], // primera vez
    ]);
    const changes = rankChanges(before, after, context);
    expect(changes).toEqual([
      { exerciseId: BANCA, fromTierIndex: 3, toTierIndex: 4 },
      { exerciseId: SENTADILLA, fromTierIndex: null, toTierIndex: 3 },
    ]);
  });

  it('si no cambió de rango, no hay novedad', () => {
    const same = new Map([[BANCA, lift(80, 5)]]);
    expect(rankChanges(same, new Map([[BANCA, lift(82.5, 5)]]), context)).toEqual([]);
  });

  it('ignora lo que no se puede rankear', () => {
    expect(rankChanges(new Map(), new Map([[DOMINADAS, lift(10, 8)]]), context)).toEqual([]);
  });
});
