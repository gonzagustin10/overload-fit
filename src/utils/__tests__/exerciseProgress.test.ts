import type { ExerciseHistoryEntry } from '../../types/types';
import { availableMetrics, filterByRange, progressSeries, seriesPercentChange, sessionTrend } from '../exerciseProgress';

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

describe('filterByRange', () => {
  const now = Date.parse('2026-11-01T00:00:00.000Z');
  const day = 86_400_000;
  const pts = [10, 40, 100, 200, 400].map((d) => ({ x: now - d * day, y: d }));

  it('filtra por ventana hacia atrás desde now', () => {
    expect(filterByRange(pts, '1m', now).map((p) => p.y)).toEqual([10]);
    expect(filterByRange(pts, '3m', now).map((p) => p.y)).toEqual([10, 40]);
    expect(filterByRange(pts, '6m', now).map((p) => p.y)).toEqual([10, 40, 100]);
  });

  it('"all" devuelve todo (copia)', () => {
    const all = filterByRange(pts, 'all', now);
    expect(all).toEqual(pts);
    expect(all).not.toBe(pts);
  });
});

describe('sessionTrend', () => {
  const now = Date.parse('2026-11-01T00:00:00.000Z');
  const at = (daysAgo: number) => entry(new Date(now - daysAgo * 86_400_000).toISOString(), {});

  it('compara el período reciente con el anterior', () => {
    const t = sessionTrend([at(1), at(5), at(10), at(35), at(70)], now);
    expect(t).toEqual({ current: 3, previous: 1, delta: 2, percent: 200 });
  });

  it('sin período anterior no hay porcentaje', () => {
    expect(sessionTrend([at(2)], now)).toEqual({ current: 1, previous: 0, delta: 1, percent: null });
  });

  it('ignora sesiones futuras o más viejas que ambos períodos', () => {
    expect(sessionTrend([at(-3), at(90)], now)).toEqual({ current: 0, previous: 0, delta: 0, percent: null });
  });

  it('calcula la variación porcentual entre el primer y el último punto', () => {
    expect(seriesPercentChange([{ x: 2, y: 57 }, { x: 1, y: 50 }])).toBe(14);
    expect(seriesPercentChange([{ x: 1, y: 50 }])).toBeNull();
    expect(seriesPercentChange([{ x: 1, y: 0 }, { x: 2, y: 10 }])).toBeNull();
  });
});
