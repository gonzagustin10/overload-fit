import type { GripSelection, WorkoutWithSets } from '../../types/types';
import type { RecordSet } from '../personalRecords';
import { lastSessionSets } from '../previousSets';
import { computeRecentPrs, type PrWorkout } from '../recentPrs';
import { sessionPrs } from '../sessionPrs';
import { sessionRecordsForExercise } from '../sessionRecords';
import { personalRecordSetIds } from '../setPrs';

const SUPINO = { grip: 'supinated', gripWidth: null } as const;
const PRONO = { grip: 'pronated', gripWidth: null } as const;
const NONE = { grip: null, gripWidth: null } as const;

const rs = (
  workoutLogId: string,
  startedAt: string,
  setNumber: number,
  weightKg: number,
  reps: number,
  grip: Partial<GripSelection> = NONE,
): RecordSet => ({
  setNumber,
  weightKg,
  reps,
  isCompleted: true,
  isWarmup: false,
  workoutLogId,
  startedAt,
  ...grip,
});

// Antes: 60 kg con agarre prono, 40 kg con supino.
const history: RecordSet[] = [
  rs('w1', '2026-10-01T10:00:00.000Z', 1, 60, 8, PRONO),
  rs('w1', '2026-10-01T10:00:00.000Z', 2, 40, 10, SUPINO),
];

describe('personalRecordSetIds por agarre', () => {
  const workout = { id: 'now', startedAt: '2026-10-10T10:00:00.000Z' };
  const setOf = (id: string, n: number, weightKg: number, reps: number, grip: Partial<GripSelection>) => ({
    id,
    setNumber: n,
    weightKg,
    reps,
    isCompleted: true,
    isWarmup: false,
    ...grip,
  });

  it('50 kg supino bate el récord supino (40) aunque quede lejos del prono (60)', () => {
    expect([...personalRecordSetIds(history, [setOf('a', 1, 50, 8, SUPINO)], workout)]).toEqual(['a']);
  });

  it('50 kg prono no es récord: se compara con los 60 kg prono', () => {
    expect([...personalRecordSetIds(history, [setOf('a', 1, 50, 8, PRONO)], workout)]).toEqual([]);
  });

  it('un agarre sin historial no tiene récord (la primera vez no cuenta)', () => {
    const neutral = { grip: 'neutral', gripWidth: null } as const;
    expect([...personalRecordSetIds(history, [{ ...setOf('a', 1, 90, 8, SUPINO), ...neutral }], workout)]).toEqual([]);
  });

  it('las series anteriores de la sesión cuentan solo si tienen el mismo agarre', () => {
    const sets = [setOf('a', 1, 55, 8, SUPINO), setOf('b', 2, 56, 8, PRONO), setOf('c', 3, 58, 8, SUPINO)];
    // 'b' (prono, 56) no supera los 60 prono; 'c' compara contra 55 supino, no contra 56 prono.
    expect([...personalRecordSetIds(history, sets, workout)].sort()).toEqual(['a', 'c']);
  });
});

describe('sessionRecordsForExercise por agarre', () => {
  it('bate el récord solo contra el mismo agarre', () => {
    const all = [...history, rs('w2', '2026-10-10T10:00:00.000Z', 1, 50, 8, SUPINO), rs('w2', '2026-10-10T10:00:00.000Z', 2, 55, 8, PRONO)];
    const records = sessionRecordsForExercise(all, 'w2', '2026-10-10T10:00:00.000Z');
    expect(records.find((r) => r.kind === 'weight')).toMatchObject({ weightKg: 50 }); // supino sí; 55 prono no
  });

  it('sin historial con ese agarre no hay récord', () => {
    const all = [...history, rs('w2', '2026-10-10T10:00:00.000Z', 1, 99, 8, { grip: 'neutral', gripWidth: null })];
    expect(sessionRecordsForExercise(all, 'w2', '2026-10-10T10:00:00.000Z')).toEqual([]);
  });
});

describe('sessionPrs por agarre', () => {
  const saved = (sets: Partial<WorkoutWithSets['sets'][number]>[]): Pick<WorkoutWithSets, 'id' | 'startedAt' | 'sets'> => ({
    id: 'now',
    startedAt: '2026-10-10T10:00:00.000Z',
    sets: sets.map((s, i) => ({
      id: `s${i}`,
      workoutLogId: 'now',
      exerciseId: 'jalon',
      routineExerciseId: null,
      setNumber: i + 1,
      weightKg: 0,
      reps: 8,
      isCompleted: true,
      isWarmup: false,
      setType: 'normal',
      rpe: null,
      completedAt: null,
      grip: null,
      gripWidth: null,
      createdAt: '',
      updatedAt: '',
      deletedAt: null,
      ...s,
    })),
  });
  const names = new Map([['jalon', { name: 'Jalón al pecho' }]]);

  it('indica el agarre en el nombre del récord', () => {
    const prs = sessionPrs({ jalon: history }, saved([{ weightKg: 50, ...SUPINO }]), names);
    expect(prs).toHaveLength(1);
    expect(prs[0]?.exerciseName).toBe('Jalón al pecho (Supino)');
  });

  it('evalúa cada agarre por separado dentro de la misma sesión', () => {
    const prs = sessionPrs({ jalon: history }, saved([{ weightKg: 50, ...SUPINO }, { weightKg: 55, ...PRONO }]), names);
    expect(prs.map((p) => p.exerciseName)).toEqual(['Jalón al pecho (Supino)']);
  });

  it('sin agarre el nombre queda igual que antes', () => {
    const untagged = [rs('w1', '2026-10-01T10:00:00.000Z', 1, 40, 8)];
    const prs = sessionPrs({ jalon: untagged }, saved([{ weightKg: 50 }]), names);
    expect(prs[0]?.exerciseName).toBe('Jalón al pecho');
  });
});

describe('lastSessionSets ("Anterior") por agarre', () => {
  const prev: RecordSet[] = [
    rs('w1', '2026-10-01T10:00:00.000Z', 1, 60, 8, PRONO),
    rs('w2', '2026-10-08T10:00:00.000Z', 1, 40, 10, SUPINO),
    rs('w3', '2026-10-09T10:00:00.000Z', 1, 30, 12), // sin agarre registrado
  ];

  it('sin agarre pedido usa la última sesión de cualquier agarre', () => {
    expect(lastSessionSets(prev)).toEqual([{ weightKg: 30, reps: 12 }]);
  });

  it('con agarre usa solo lo hecho con ese agarre, no la sesión más reciente', () => {
    expect(lastSessionSets(prev, PRONO)).toEqual([{ weightKg: 60, reps: 8 }]);
    expect(lastSessionSets(prev, SUPINO)).toEqual([{ weightKg: 40, reps: 10 }]);
  });

  it('un agarre sin historial cae a lo registrado sin agarre', () => {
    expect(lastSessionSets(prev, { grip: 'neutral', gripWidth: null })).toEqual([{ weightKg: 30, reps: 12 }]);
  });

  it('si ni siquiera hay registros sin agarre, no muestra nada', () => {
    expect(lastSessionSets(prev.slice(0, 2), { grip: 'neutral', gripWidth: null })).toEqual([]);
  });

  it('pedir "sin agarre" no cae a los que sí tenían', () => {
    expect(lastSessionSets(prev.slice(0, 2), NONE)).toEqual([]);
  });
});

describe('computeRecentPrs por agarre', () => {
  const workout = (day: number, sets: { weightKg: number; reps: number; grip: 'pronated' | 'supinated' }[]): PrWorkout => ({
    startedAt: `2026-10-${String(day).padStart(2, '0')}T10:00:00.000Z`,
    finishedAt: `2026-10-${String(day).padStart(2, '0')}T11:00:00.000Z`,
    exercises: [
      {
        exercise: { id: 'jalon', name: 'Jalón al pecho' },
        sets: sets.map((s) => ({ ...s, isCompleted: true, isWarmup: false, gripWidth: null })),
      },
    ],
  });

  it('un agarre nuevo con menos peso no es PR ni rompe la comparación del otro', () => {
    const prs = computeRecentPrs([
      workout(1, [{ weightKg: 60, reps: 8, grip: 'pronated' }]),
      workout(8, [{ weightKg: 40, reps: 8, grip: 'supinated' }]),
      workout(15, [{ weightKg: 65, reps: 8, grip: 'pronated' }]),
    ]);
    expect(prs).toHaveLength(1);
    expect(prs[0]?.exerciseName).toBe('Jalón al pecho (Prono)');
    expect(prs[0]?.weightKg).toBe(65);
  });

  it('mejorar en el agarre supino es PR contra el supino anterior', () => {
    const prs = computeRecentPrs([
      workout(1, [{ weightKg: 60, reps: 8, grip: 'pronated' }]),
      workout(8, [{ weightKg: 40, reps: 8, grip: 'supinated' }]),
      workout(15, [{ weightKg: 45, reps: 8, grip: 'supinated' }]),
    ]);
    expect(prs.map((p) => p.exerciseName)).toEqual(['Jalón al pecho (Supino)']);
  });
});
