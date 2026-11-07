import type { RecordSet } from '../personalRecords';
import { sessionRecords, sessionRecordsForExercise } from '../sessionRecords';

let n = 0;
const set = (workoutLogId: string, weightKg: number, reps: number): RecordSet => ({
  setNumber: ++n,
  weightKg,
  reps,
  isCompleted: true,
  isWarmup: false,
  workoutLogId,
  startedAt: `2026-10-0${workoutLogId}T10:00:00.000Z`,
});

describe('sessionRecordsForExercise', () => {
  const history = [set('1', 80, 8), set('2', 85, 5), set('3', 90, 5), set('3', 80, 8)];

  it('detecta los récords que batió la sesión frente a lo anterior', () => {
    const kinds = sessionRecordsForExercise(history, '3', '2026-10-03T10:00:00.000Z').map((r) => r.kind);
    expect(kinds).toEqual(expect.arrayContaining(['weight', 'one_rep_max']));
    expect(kinds).not.toContain('reps');
    expect(kinds).not.toContain('set_volume'); // 90×5 = 450 no supera 80×8 = 640
  });

  it('compara solo con sesiones anteriores, no con las posteriores', () => {
    const records = sessionRecordsForExercise(history, '2', '2026-10-02T10:00:00.000Z');
    expect(records.find((r) => r.kind === 'weight')).toMatchObject({ weightKg: 85, reps: 5 });
  });

  it('la primera sesión del ejercicio no cuenta como récord', () => {
    expect(sessionRecordsForExercise(history, '1', '2026-10-01T10:00:00.000Z')).toEqual([]);
  });

  it('sin superar nada no devuelve récords', () => {
    const flat = [set('1', 100, 5), set('2', 80, 5)];
    expect(sessionRecordsForExercise(flat, '2', '2026-10-02T10:00:00.000Z')).toEqual([]);
  });
});

describe('sessionRecords', () => {
  it('agrupa por ejercicio y omite los que no tienen historial cargado', () => {
    const result = sessionRecords(
      { a: [set('1', 50, 10), set('2', 60, 10)] },
      { id: '2', startedAt: '2026-10-02T10:00:00.000Z', exercises: [{ exercise: { id: 'a' } }, { exercise: { id: 'b' } }] },
    );
    expect([...result.keys()]).toEqual(['a']);
  });
});
