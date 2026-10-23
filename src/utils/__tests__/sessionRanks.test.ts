import type { SetLog, WorkoutWithSets } from '../../types/types';
import type { RecordSet } from '../personalRecords';
import { sessionRankChanges } from '../sessionRanks';

const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const BANCA = id(1);
const SENTADILLA = id(27);

const past = (weightKg: number, reps: number): RecordSet => ({
  setNumber: 1,
  weightKg,
  reps,
  isCompleted: true,
  isWarmup: false,
  workoutLogId: 'old',
  startedAt: '2026-10-01T10:00:00.000Z',
});
const set = (exerciseId: string, weightKg: number, reps: number, extra: Partial<SetLog> = {}): SetLog =>
  ({ id: `${exerciseId}-${weightKg}`, exerciseId, setNumber: 1, weightKg, reps, isCompleted: true, isWarmup: false, ...extra }) as SetLog;
const session = (sets: SetLog[]) => ({ id: 'new', startedAt: '2026-10-23T10:00:00.000Z', sets }) as Pick<WorkoutWithSets, 'id' | 'startedAt' | 'sets'>;

const context = {
  sex: 'male' as const,
  bodyWeightKg: 80,
  unit: 'kg' as const,
  exercises: new Map([
    [BANCA, { equipment: 'barbell' as const }],
    [SENTADILLA, { equipment: 'barbell' as const }],
  ]),
};

describe('sessionRankChanges', () => {
  it('detecta el ejercicio que subió de rango con la sesión', () => {
    // Antes: 70 × 5 → 81,7 (Oro). Hoy: 90 × 5 → 105 (Platino).
    const changes = sessionRankChanges({ [BANCA]: [past(70, 5)] }, session([set(BANCA, 90, 5)]), context);
    expect(changes).toEqual([{ exerciseId: BANCA, fromTierIndex: 3, toTierIndex: 4 }]);
  });

  it('un ejercicio con historial que sigue en el mismo rango no cuenta', () => {
    expect(sessionRankChanges({ [BANCA]: [past(80, 5)] }, session([set(BANCA, 82.5, 5)]), context)).toEqual([]);
  });

  it('la primera vez con un ejercicio da su rango inicial, siempre que se conozca su historial', () => {
    const changes = sessionRankChanges({ [SENTADILLA]: [] }, session([set(SENTADILLA, 100, 5)]), context);
    expect(changes).toEqual([{ exerciseId: SENTADILLA, fromTierIndex: null, toTierIndex: 3 }]);
    // Sin saber el historial no se afirma nada.
    expect(sessionRankChanges({}, session([set(SENTADILLA, 100, 5)]), context)).toEqual([]);
  });

  it('ignora calentamientos y series sin completar', () => {
    const sets = [set(BANCA, 200, 5, { isWarmup: true }), set(BANCA, 200, 5, { isCompleted: false, id: 'x' })];
    expect(sessionRankChanges({ [BANCA]: [past(70, 5)] }, session(sets), context)).toEqual([]);
  });
});
