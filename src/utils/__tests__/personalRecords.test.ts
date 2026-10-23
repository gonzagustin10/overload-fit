import { computePersonalRecords, EMPTY_RECORDS, findNewRecords, type RecordSet } from '../personalRecords';

let n = 0;
const set = (workoutLogId: string, weightKg: number, reps: number, extra: Partial<RecordSet> = {}): RecordSet => ({
  setNumber: ++n,
  weightKg,
  reps,
  isCompleted: true,
  isWarmup: false,
  workoutLogId,
  startedAt: `2026-10-0${workoutLogId}T10:00:00.000Z`,
  ...extra,
});

describe('computePersonalRecords', () => {
  const history = [
    set('1', 80, 8),
    set('1', 80, 7),
    set('2', 85, 5),
    set('2', 70, 12),
    set('2', 100, 1, { isWarmup: true }),
    set('3', 90, 3, { isCompleted: false }),
  ];

  it('calcula cada récord sobre las series efectivas', () => {
    const records = computePersonalRecords(history);

    expect(records.heaviest).toMatchObject({ weightKg: 85, reps: 5, workoutLogId: '2' });
    // Epley: 80 × 8 → 101,3 supera a 85 × 5 → 99,2 y a 70 × 12 → 98.
    expect(records.bestOneRepMax).toMatchObject({ weightKg: 80, reps: 8, oneRepMaxKg: 101.3 });
    expect(records.bestSetVolume).toMatchObject({ weightKg: 70, reps: 12, volumeKg: 840 });
    // Sesión 1: 640 + 560 = 1200 · sesión 2: 425 + 840 = 1265
    expect(records.bestSessionVolume).toMatchObject({ workoutLogId: '2', volumeKg: 1265 });
    expect(records.mostReps).toMatchObject({ weightKg: 70, reps: 12 });
  });

  it('a igual peso máximo gana la serie con más reps', () => {
    expect(computePersonalRecords([set('1', 60, 5), set('1', 60, 8)]).heaviest?.reps).toBe(8);
  });

  it('en ejercicios sin peso solo hay récord de reps', () => {
    const records = computePersonalRecords([set('1', 0, 10), set('2', 0, 14)]);
    expect(records).toMatchObject({ heaviest: null, bestOneRepMax: null, bestSetVolume: null, bestSessionVolume: null });
    expect(records.mostReps?.reps).toBe(14);
  });

  it('sin series devuelve todo vacío', () => {
    expect(computePersonalRecords([])).toEqual(EMPTY_RECORDS);
  });
});

describe('findNewRecords', () => {
  const reference = computePersonalRecords([set('1', 80, 8)]);

  it('detecta peso, 1RM y volumen superados', () => {
    expect(findNewRecords(reference, { weightKg: 82.5, reps: 8 })).toEqual(['weight', 'one_rep_max', 'set_volume']);
    expect(findNewRecords(reference, { weightKg: 80, reps: 9 })).toEqual(['one_rep_max', 'set_volume']);
    expect(findNewRecords(reference, { weightKg: 85, reps: 2 })).toEqual(['weight']);
  });

  it('igualar no es récord', () => {
    expect(findNewRecords(reference, { weightKg: 80, reps: 8 })).toEqual([]);
  });

  it('la primera vez que se hace el ejercicio no hay récord', () => {
    expect(findNewRecords(EMPTY_RECORDS, { weightKg: 100, reps: 10 })).toEqual([]);
  });

  it('con peso corporal cuenta superar las reps', () => {
    const bodyweight = computePersonalRecords([set('1', 0, 10)]);
    expect(findNewRecords(bodyweight, { weightKg: 0, reps: 11 })).toEqual(['reps']);
    expect(findNewRecords(bodyweight, { weightKg: 0, reps: 10 })).toEqual([]);
  });
});
