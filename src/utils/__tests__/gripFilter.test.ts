import type { ExerciseHistoryEntry, SetLog } from '../../types/types';
import type { RecordSet } from '../personalRecords';
import { applyGripFilter, defaultGripFilter, distinctGrips } from '../gripFilter';
import { calculateSessionMetrics } from '../workoutMetrics';

const meta = { createdAt: '', updatedAt: '', deletedAt: null };

const set = (n: number, weightKg: number, reps: number, extra: Partial<SetLog> = {}): SetLog => ({
  id: `s${n}`,
  workoutLogId: 'w',
  exerciseId: 'e',
  routineExerciseId: null,
  setNumber: n,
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

const entry = (workoutLogId: string, startedAt: string, sets: SetLog[]): ExerciseHistoryEntry => ({
  workoutLogId,
  splitDayName: 'Torso A',
  startedAt,
  finishedAt: startedAt,
  sets,
  ...calculateSessionMetrics(sets),
});

const SUPINO = { grip: 'supinated', gripWidth: 'wide' } as const;
const PRONO = { grip: 'pronated', gripWidth: 'medium' } as const;

// Más reciente primero, como lo devuelve el repositorio.
const history = [
  entry('w3', '2026-10-20T10:00:00.000Z', [set(1, 50, 10, SUPINO), set(2, 50, 9, SUPINO)]),
  entry('w2', '2026-10-13T10:00:00.000Z', [set(1, 70, 8, PRONO), set(2, 40, 12, SUPINO)]),
  entry('w1', '2026-10-06T10:00:00.000Z', [set(1, 45, 10)]),
];

describe('distinctGrips', () => {
  it('lista cada agarre una vez, el de la sesión más reciente primero', () => {
    expect(distinctGrips(history)).toEqual([SUPINO, PRONO, { grip: null, gripWidth: null }]);
  });

  it('ignora las series sin completar', () => {
    const onlyPending = [entry('w', '2026-10-20T10:00:00.000Z', [set(1, 50, 0, { ...SUPINO, isCompleted: false })])];
    expect(distinctGrips(onlyPending)).toEqual([]);
  });
});

describe('defaultGripFilter', () => {
  it('con más de un agarre usa el último', () => {
    expect(defaultGripFilter(distinctGrips(history))).toEqual(SUPINO);
  });
  it('con un solo agarre o ninguno muestra todo', () => {
    expect(defaultGripFilter([SUPINO])).toBe('all');
    expect(defaultGripFilter([])).toBe('all');
  });
});

describe('applyGripFilter', () => {
  const recordSets: RecordSet[] = [
    { setNumber: 1, weightKg: 70, reps: 8, isCompleted: true, isWarmup: false, workoutLogId: 'w2', startedAt: '2026-10-13T10:00:00.000Z', ...PRONO },
    { setNumber: 1, weightKg: 50, reps: 10, isCompleted: true, isWarmup: false, workoutLogId: 'w3', startedAt: '2026-10-20T10:00:00.000Z', ...SUPINO },
  ];

  it('"all" no filtra nada', () => {
    const result = applyGripFilter(history, recordSets, 'all');
    expect(result.history).toHaveLength(3);
    expect(result.recordSets).toHaveLength(2);
  });

  it('se queda con las sesiones y series del agarre elegido', () => {
    const result = applyGripFilter(history, recordSets, PRONO);
    expect(result.history.map((h) => h.workoutLogId)).toEqual(['w2']);
    expect(result.recordSets.map((s) => s.workoutLogId)).toEqual(['w2']);
  });

  it('recalcula las métricas de una sesión mixta con solo las series del agarre', () => {
    const [w2] = applyGripFilter(history, recordSets, SUPINO).history.filter((h) => h.workoutLogId === 'w2');
    expect(w2?.sets).toHaveLength(1);
    expect(w2?.topWeightKg).toBe(40); // el 70 kg fue con otro agarre
    expect(w2?.totalReps).toBe(12);
  });

  it('un agarre sin series no deja sesiones', () => {
    expect(applyGripFilter(history, recordSets, { grip: 'neutral', gripWidth: null }).history).toEqual([]);
  });
});
