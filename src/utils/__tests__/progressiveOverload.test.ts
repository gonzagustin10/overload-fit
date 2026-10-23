import {
  bestSetsOf,
  calculatePositionAwareProgression,
  calculateProgression,
  getIncrementSteps,
  getPositionShift,
  getWeightIncrementKg,
} from '../progressiveOverload';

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

  it('mantiene el peso y suma reps si ninguna serie llegó al tope', () => {
    const result = calculateProgression(prescription, [set(1, 40, 7), set(2, 40, 7), set(3, 40, 6)]);
    expect(result.action).toBe('increase_reps');
    expect(result.suggestedWeightKg).toBe(40);
    expect(result.sets.map((s) => s.targetReps)).toEqual([8, 8, 7]);
  });

  it('serie por serie: solo sube el peso de las series que llegaron al tope', () => {
    const result = calculateProgression(prescription, [set(1, 40, 8), set(2, 40, 8), set(3, 40, 7)]);
    expect(result.action).toBe('increase_weight');
    expect(result.sets.map((s) => [s.weightKg, s.targetReps])).toEqual([
      [42.5, 6],
      [42.5, 6],
      [40, 8],
    ]);
  });

  it('respeta series con pesos distintos (top set + bajada)', () => {
    const result = calculateProgression(prescription, [set(1, 45, 6), set(2, 40, 8), set(3, 40, 8)]);
    expect(result.sets.map((s) => [s.weightKg, s.targetReps])).toEqual([
      [45, 7],
      [42.5, 6],
      [42.5, 6],
    ]);
  });

  it('cuando todas llegan al tope suben juntas: 3×10 con 42,5 kg en 8-10 → 45 kg × 8', () => {
    const result = calculateProgression({ ...prescription, repRangeMin: 8, repRangeMax: 10 }, [
      set(1, 42.5, 10),
      set(2, 42.5, 10),
      set(3, 42.5, 10),
    ]);
    expect(result.sets.map((s) => [s.weightKg, s.targetReps])).toEqual([
      [45, 8],
      [45, 8],
      [45, 8],
    ]);
    expect(result.message).toContain('Subí a 45 kg (+2.5)');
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

describe('salto doble cuando sobró margen', () => {
  const barra = { exerciseId: 'sentadilla', targetSets: 3, repRangeMin: 6, repRangeMax: 10, weightIncrementKg: 2.5 };

  it('en barra pesada con reps de sobra sube 5 kg en vez de 2,5', () => {
    const result = calculateProgression(barra, [set(1, 60, 12), set(2, 60, 12), set(3, 60, 12)]);
    expect(result.suggestedWeightKg).toBe(65);
    expect(result.message).toContain('+5');
  });

  it('justo en el tope sube un solo incremento', () => {
    const result = calculateProgression(barra, [set(1, 60, 10), set(2, 60, 10), set(3, 60, 10)]);
    expect(result.suggestedWeightKg).toBe(62.5);
  });

  it('cada serie decide su salto: la que quedó justa sube uno solo', () => {
    const result = calculateProgression(barra, [set(1, 60, 13), set(2, 60, 12), set(3, 60, 10)]);
    expect(result.sets.map((s) => s.weightKg)).toEqual([65, 65, 62.5]);
  });

  it('se puede desactivar', () => {
    const result = calculateProgression(barra, [set(1, 60, 12), set(2, 60, 12), set(3, 60, 12)], {
      allowDoubleJump: false,
    });
    expect(result.suggestedWeightKg).toBe(62.5);
  });

  it('en mancuernas livianas, máquinas (+10) o peso corporal no salta doble', () => {
    expect(getIncrementSteps(20, 12, 2.5, 6)).toBe(1);
    expect(getIncrementSteps(50, 12, 5, 6)).toBe(1);
    expect(getIncrementSteps(0, 15, 2.5, 6)).toBe(1);
  });
});

describe('getPositionShift (orden real vs. orden de la rutina)', () => {
  const at = (minute: number) => `2026-10-20T10:${String(minute).padStart(2, '0')}:00.000Z`;
  // Rutina: cuádriceps (0), femorales (1), gemelos (2).
  const session = (quads: number | null, hams: number | null, calves: number | null) => [
    { exerciseId: 'quads', plannedPosition: 0, firstCompletedAt: quads === null ? null : at(quads) },
    { exerciseId: 'hams', plannedPosition: 1, firstCompletedAt: hams === null ? null : at(hams) },
    { exerciseId: 'calves', plannedPosition: 2, firstCompletedAt: calves === null ? null : at(calves) },
  ];

  it('en el orden de la rutina no hay corrimiento', () => {
    expect(getPositionShift('hams', session(0, 10, 20))).toBeNull();
  });

  it('femorales antes que cuádriceps: femorales "earlier", cuádriceps "later"', () => {
    const swapped = session(10, 0, 20);
    expect(getPositionShift('hams', swapped)).toBe('earlier');
    expect(getPositionShift('quads', swapped)).toBe('later');
    expect(getPositionShift('calves', swapped)).toBeNull();
  });

  it('un ejercicio salteado no corre a los demás', () => {
    expect(getPositionShift('hams', session(null, 0, 10))).toBeNull();
  });

  it('un ejercicio fuera de la rutina no tiene corrimiento', () => {
    const extra = [...session(0, 10, 20), { exerciseId: 'extra', plannedPosition: null, firstCompletedAt: at(5) }];
    expect(getPositionShift('extra', extra)).toBeNull();
    expect(getPositionShift('hams', extra)).toBeNull();
  });
});

describe('progresión según el orden de la última sesión', () => {
  const barra = { exerciseId: 'sentadilla', targetSets: 3, repRangeMin: 6, repRangeMax: 10, weightIncrementKg: 2.5 };

  it('hecho ANTES de lo habitual: sin salto doble, de a +1 rep y con aclaración', () => {
    const fresh = [set(1, 60, 12), set(2, 60, 12), set(3, 60, 12)];
    const earlier = calculatePositionAwareProgression(barra, { sets: fresh, positionShift: 'earlier' });
    expect(earlier.suggestedWeightKg).toBe(62.5); // en su lugar habría sido 65
    expect(earlier.note).toMatch(/antes de lo habitual/);

    const short = calculatePositionAwareProgression(barra, { sets: [set(1, 60, 6)], positionShift: 'earlier' });
    expect(short.sets[0]?.targetReps).toBe(7); // en su lugar habría sido +2
  });

  it('hecho DESPUÉS de lo habitual: no baja las metas por la fatiga', () => {
    const before = [set(1, 60, 9), set(2, 60, 9), set(3, 60, 8)];
    const tired = [set(1, 60, 7), set(2, 60, 7), set(3, 60, 6)];
    const later = calculatePositionAwareProgression(barra, { sets: tired, positionShift: 'later', previousSets: before });
    expect(later.sets.map((s) => [s.weightKg, s.targetReps])).toEqual([
      [60, 10],
      [60, 10],
      [60, 9],
    ]);
    expect(later.note).toMatch(/más tarde/);
  });

  it('sin corrimiento es la progresión de siempre', () => {
    const sets = [set(1, 60, 12), set(2, 60, 12), set(3, 60, 12)];
    expect(calculatePositionAwareProgression(barra, { sets, positionShift: null })).toEqual(calculateProgression(barra, sets));
  });

  it('bestSetsOf toma, serie por serie, la más fuerte (1RM estimado)', () => {
    const best = bestSetsOf([set(1, 62.5, 6), set(2, 62.5, 5)], [set(1, 60, 10), set(2, 60, 6), set(3, 60, 6)]);
    expect(best.map((s) => [s.weightKg, s.reps])).toEqual([
      [60, 10],
      [62.5, 5],
      [60, 6],
    ]);
  });
});

describe('series descendentes', () => {
  it('no cuentan para comparar serie por serie', () => {
    const withDrop = [
      set(1, 40, 8),
      set(2, 40, 8),
      set(3, 40, 8),
      { ...set(4, 30, 6), setType: 'drop' as const },
    ];
    const withoutDrop = withDrop.slice(0, 3);
    expect(calculateProgression(prescription, withDrop)).toEqual(calculateProgression(prescription, withoutDrop));
    expect(calculateProgression(prescription, withDrop).action).toBe('increase_weight');
  });
});
