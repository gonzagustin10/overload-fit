import { calculateProgression, getWeightIncrementKg } from '../progressiveOverload';

describe('getWeightIncrementKg', () => {
  it('máquinas y poleas suben de a 5 kg; mancuernas, barra y el resto de a 2,5 kg', () => {
    expect(getWeightIncrementKg('machine')).toBe(5);
    expect(getWeightIncrementKg('cable')).toBe(5);
    expect(getWeightIncrementKg('dumbbell')).toBe(2.5);
    expect(getWeightIncrementKg('barbell')).toBe(2.5);
    expect(getWeightIncrementKg('bodyweight')).toBe(2.5);
  });

  it('un incremento configurado en la rutina tiene prioridad', () => {
    expect(getWeightIncrementKg('machine', 2.5)).toBe(2.5);
    expect(getWeightIncrementKg('dumbbell', 1)).toBe(1);
  });
});

const prescription = {
  exerciseId: 'ex-1',
  targetSets: 3,
  repRangeMin: 6,
  repRangeMax: 8,
  weightIncrementKg: null,
};

const set = (setNumber: number, weightKg: number, reps: number, isWarmup = false) => ({
  setNumber,
  weightKg,
  reps,
  isCompleted: true,
  isWarmup,
});

describe('calculateProgression', () => {
  it('sin historial sugiere empezar en el piso del rango', () => {
    const result = calculateProgression(prescription, []);
    expect(result.action).toBe('start');
    expect(result.sets.map((s) => s.targetReps)).toEqual([6, 6, 6]);
  });

  it('sube el peso y vuelve al piso cuando todas las series llegan al tope', () => {
    const result = calculateProgression(prescription, [
      set(1, 20, 5, true),
      set(2, 40, 8),
      set(3, 40, 8),
      set(4, 40, 8),
    ]);
    expect(result.action).toBe('increase_weight');
    expect(result.suggestedWeightKg).toBe(42.5);
    expect(result.sets.map((s) => s.targetReps)).toEqual([6, 6, 6]);
  });

  it('mantiene el peso y suma reps si no llegó al tope', () => {
    const result = calculateProgression(prescription, [set(1, 40, 8), set(2, 40, 7), set(3, 40, 6)]);
    expect(result.action).toBe('increase_reps');
    expect(result.suggestedWeightKg).toBe(40);
    expect(result.sets.map((s) => s.targetReps)).toEqual([8, 8, 7]);
  });

  it('sugiere +2 cuando está lejos del tope y completa series faltantes', () => {
    const result = calculateProgression({ ...prescription, repRangeMin: 8, repRangeMax: 12 }, [
      set(1, 30, 8),
      set(2, 30, 7),
    ]);
    expect(result.sets.map((s) => s.targetReps)).toEqual([10, 9, 9]);
  });

  it('respeta el incremento propio del ejercicio', () => {
    const result = calculateProgression({ ...prescription, weightIncrementKg: 5 }, [
      set(1, 22.5, 8),
      set(2, 22.5, 8),
      set(3, 22.5, 9),
    ]);
    expect(result.suggestedWeightKg).toBe(27.5);
  });
});
