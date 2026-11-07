import type { UUID } from '../../types/types';
import { buildMappingRows } from '../import/mappingRows';
import type { ImportedWorkout } from '../import/types';

const set = { setType: 'normal' as const, weightKg: 50, reps: 8, rpe: null };
const workouts: ImportedWorkout[] = [
  {
    title: 'Push A',
    startedAt: '2026-05-12T10:00:00.000Z',
    finishedAt: '2026-05-12T11:00:00.000Z',
    notes: null,
    exercises: [
      { name: 'Bench Press (Barbell)', sets: [set, set, set, set] },
      { name: 'Ejercicio raro', sets: [set] },
    ],
  },
  {
    title: 'Pull A',
    startedAt: '2026-05-14T10:00:00.000Z',
    finishedAt: '2026-05-14T11:00:00.000Z',
    notes: null,
    exercises: [{ name: 'Pull Up', sets: [set, set, set] }],
  },
];
const matched = new Map<string, UUID>([
  ['Bench Press (Barbell)', 'ex-1' as UUID],
  ['Pull Up', 'ex-2' as UUID],
]);
const names: Record<string, string> = { 'ex-1': 'Press de banca', 'ex-2': 'Dominadas' };

describe('buildMappingRows', () => {
  it('arma una fila por ejercicio de cada sesión con su nombre en la app', () => {
    const rows = buildMappingRows(workouts, matched, (id) => names[id], 10);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ workout: 'Push A', sets: 4, exercise: 'Bench Press (Barbell)', mapped: 'Press de banca' });
    expect(rows[2]).toMatchObject({ workout: 'Pull A', sets: 3, mapped: 'Dominadas' });
  });

  it('deja mapped en null si el ejercicio no se emparejó solo', () => {
    expect(buildMappingRows(workouts, matched, (id) => names[id], 10)[1]?.mapped).toBeNull();
  });

  it('respeta el límite', () => {
    expect(buildMappingRows(workouts, matched, (id) => names[id], 2)).toHaveLength(2);
  });
});
