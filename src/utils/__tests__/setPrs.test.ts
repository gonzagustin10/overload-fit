import type { RecordSet } from '../personalRecords';
import { personalRecordSetIds } from '../setPrs';

const history: RecordSet[] = [
  { workoutLogId: 'old', startedAt: '2026-10-01T10:00:00.000Z', setNumber: 1, weightKg: 40, reps: 8, isCompleted: true, isWarmup: false },
];
const workout = { id: 'now', startedAt: '2026-10-08T10:00:00.000Z' };
const set = (n: number, weightKg: number, reps: number, isCompleted = true, isWarmup = false) => ({
  id: `s${n}`, setNumber: n, weightKg, reps, isCompleted, isWarmup,
});

describe('personalRecordSetIds', () => {
  it('marca solo la primera serie que supera el historial', () => {
    const ids = personalRecordSetIds(history, [set(1, 45, 8), set(2, 45, 8), set(3, 30, 8)], workout);
    expect([...ids]).toEqual(['s1']);
  });

  it('ignora pendientes y calentamiento', () => {
    expect(personalRecordSetIds(history, [set(1, 60, 8, false), set(2, 60, 8, true, true)], workout).size).toBe(0);
  });

  it('sin historial no hay récords', () => {
    expect(personalRecordSetIds(undefined, [set(1, 45, 8)], workout).size).toBe(0);
    expect(personalRecordSetIds([], [set(1, 45, 8)], workout).size).toBe(0);
  });
});
