import type { ExerciseHistoryEntry } from '../../types/types';
import { availableMetrics, progressSeries } from '../exerciseProgress';

const entry = (startedAt: string, values: Partial<ExerciseHistoryEntry>): ExerciseHistoryEntry => ({
  workoutLogId: startedAt,
  splitDayName: 'Torso A',
  startedAt,
  finishedAt: startedAt,
  sets: [],
  workingSets: 3,
  totalReps: 24,
  totalVolumeKg: 960,
  topWeightKg: 40,
  estimatedOneRepMaxKg: 50.7,
  ...values,
});

describe('exerciseProgress', () => {
  const history = [
    entry('2026-10-10T10:00:00.000Z', { estimatedOneRepMaxKg: 52 }),
    entry('2026-10-01T10:00:00.000Z', {}),
  ];

  it('ordena del más viejo al más nuevo', () => {
    expect(progressSeries(history, 'one_rep_max').map((p) => p.y)).toEqual([50.7, 52]);
  });

  it('con peso ofrece 1RM, peso máximo y volumen; sin peso, solo reps', () => {
    expect(availableMetrics(history)).toEqual(['one_rep_max', 'top_weight', 'volume']);
    const bodyweight = [entry('2026-10-01T10:00:00.000Z', { topWeightKg: 0, estimatedOneRepMaxKg: null, totalVolumeKg: 0 })];
    expect(availableMetrics(bodyweight)).toEqual(['reps']);
    expect(progressSeries(bodyweight, 'reps').map((p) => p.y)).toEqual([24]);
    expect(progressSeries(bodyweight, 'volume')).toEqual([]);
  });
});
