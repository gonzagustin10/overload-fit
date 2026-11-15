import type { ProgressionSuggestion, SetLog, WorkoutWithSets } from '../../types/types';
import { formatClock, formatWeight, parseNumericInput } from '../format';
import { fromDisplayWeight } from '../units';
import { countIncompleteSets, formatSuggestion, summarizeWorkout } from '../workoutSummary';

const meta = { createdAt: '', updatedAt: '', deletedAt: null };

const set = (exerciseId: string, setNumber: number, weightKg: number, reps: number, extra: Partial<SetLog> = {}): SetLog => ({
  id: `${exerciseId}-${setNumber}`,
  workoutLogId: 'w',
  exerciseId,
  routineExerciseId: null,
  setNumber,
  weightKg,
  reps,
  isCompleted: true,
  isWarmup: false,
  setType: 'normal',
  rpe: null,
  completedAt: null,
  grip: null,
  gripWidth: null,
  ...meta,
  ...extra,
});

describe('summarizeWorkout', () => {
  it('suma volumen y series efectivas, ignorando calentamiento y no completadas', () => {
    const workout: WorkoutWithSets = {
      id: 'w',
      userId: 'u',
      splitDayId: null,
      splitDayName: 'Torso A',
      startedAt: '2026-10-11T10:00:00.000Z',
      finishedAt: '2026-10-11T11:12:00.000Z',
      notes: null,
      ...meta,
      sets: [
        set('press', 1, 20, 10, { isWarmup: true }),
        set('press', 2, 42.5, 6),
        set('press', 3, 42.5, 6),
        set('jalon', 1, 50, 10),
        set('jalon', 2, 50, 8, { isCompleted: false }),
        set('vuelos', 1, 10, 0, { isCompleted: false }),
      ],
    };

    expect(summarizeWorkout(workout)).toEqual({
      totalVolumeKg: 42.5 * 12 + 500,
      completedSets: 3,
      durationMinutes: 72,
      exerciseCount: 2,
    });
  });
});

describe('countIncompleteSets', () => {
  it('cuenta las series sin marcar', () => {
    expect(
      countIncompleteSets([
        { sets: [{ isCompleted: true }, { isCompleted: false }] },
        { sets: [{ isCompleted: false }] },
      ]),
    ).toBe(2);
  });
});

describe('formatSuggestion', () => {
  const base: Omit<ProgressionSuggestion, 'action' | 'sets'> = {
    exerciseId: 'x',
    previousWeightKg: 40,
    suggestedWeightKg: 42.5,
    message: '',
  };
  const range = { repRangeMin: 6, repRangeMax: 8 };
  const sets = (reps: number[], weightKg = 50) => reps.map((targetReps, i) => ({ setNumber: i + 1, weightKg, targetReps }));

  it('describe cada tipo de sugerencia', () => {
    expect(formatSuggestion({ ...base, action: 'increase_weight', sets: sets([6, 6], 42.5) }, range)).toBe(
      'Subí a 42.5 kg (+2.5) × 6-8 reps',
    );
    expect(
      formatSuggestion({ ...base, action: 'increase_reps', suggestedWeightKg: 50, sets: sets([8, 8, 7]) }, range),
    ).toBe('Mantené 50 kg e intentá 8/8/7 reps');
    expect(
      formatSuggestion({ ...base, action: 'increase_reps', suggestedWeightKg: 50, sets: sets([8, 8]) }, range),
    ).toBe('Mantené 50 kg e intentá 8 reps');
    expect(formatSuggestion({ ...base, action: 'start', suggestedWeightKg: null, sets: [] }, range)).toBe(
      'Primera vez: elegí un peso para 6-8 reps',
    );
  });

  it('con pesos distintos detalla cada serie', () => {
    const mixed = [
      { setNumber: 1, weightKg: 42.5, targetReps: 6 },
      { setNumber: 2, weightKg: 42.5, targetReps: 6 },
      { setNumber: 3, weightKg: 40, targetReps: 8 },
    ];
    expect(formatSuggestion({ ...base, action: 'increase_weight', sets: mixed }, range)).toBe(
      'Subí donde llegaste al tope: S1 42.5×6 · S2 42.5×6 · S3 40×8',
    );
  });

  it('la primera vez muestra el peso estimado, o la barra vacía si quedó por debajo', () => {
    const start = { ...base, action: 'start' as const, previousWeightKg: null, suggestedWeightKg: 42.5, sets: sets([6], 42.5) };
    expect(formatSuggestion({ ...start, startingLoad: { assumedBodyWeight: false, atMinimum: false } }, range)).toBe(
      'Primera vez: probá 42.5 kg × 6-8 reps (estimado)',
    );
    expect(
      formatSuggestion({ ...start, suggestedWeightKg: 20, startingLoad: { assumedBodyWeight: true, atMinimum: true } }, range),
    ).toBe('Primera vez: empezá con la barra vacía (20 kg) × 6-8 reps');
  });

  it('en lb muestra los pesos y el salto convertidos', () => {
    const previous = fromDisplayWeight(135, 'lb');
    const next = fromDisplayWeight(140, 'lb');
    expect(
      formatSuggestion(
        { ...base, previousWeightKg: previous, suggestedWeightKg: next, action: 'increase_weight', sets: sets([6], next) },
        range,
        'lb',
      ),
    ).toBe('Subí a 140 lb (+5) × 6-8 reps');
  });
});

describe('format helpers', () => {
  it('formatClock siempre usa HH:MM:SS', () => {
    expect(formatClock(0)).toBe('00:00:00');
    expect(formatClock(3725)).toBe('01:02:05');
  });

  it('formatWeight no muestra ceros de más', () => {
    expect(formatWeight(40)).toBe('40');
    expect(formatWeight(42.5)).toBe('42.5');
  });

  it('parseNumericInput acepta coma decimal y rechaza entradas incompletas', () => {
    expect(parseNumericInput('42,5', { decimals: true })).toBe(42.5);
    expect(parseNumericInput('42.', { decimals: true })).toBe(42);
    expect(parseNumericInput('', { decimals: true })).toBeNull();
    expect(parseNumericInput('-3', { decimals: true })).toBeNull();
    expect(parseNumericInput('8', { decimals: false })).toBe(8);
    expect(parseNumericInput('8.5', { decimals: false })).toBeNull();
  });
});
