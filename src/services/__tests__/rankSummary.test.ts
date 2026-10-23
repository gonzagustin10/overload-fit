import { useProfileStore } from '../../store/useProfileStore';
import type { BodyWeightLog, Exercise, SetLog } from '../../types/types';
import type { RecordSet } from '../../utils/personalRecords';
import { rankChangesForSummary } from '../rankSummary';

const BANCA = '00000000-0000-4000-8000-000000000001';
const exercises = new Map([[BANCA, { id: BANCA, name: 'Press de banca con barra', equipment: 'barbell' } as Exercise]]);

const past: RecordSet = {
  setNumber: 1,
  weightKg: 70,
  reps: 5,
  isCompleted: true,
  isWarmup: false,
  workoutLogId: 'old',
  startedAt: '2026-10-01T10:00:00.000Z',
};
const saved = {
  id: 'new',
  startedAt: '2026-10-23T10:00:00.000Z',
  sets: [{ id: 's', exerciseId: BANCA, setNumber: 1, weightKg: 90, reps: 5, isCompleted: true, isWarmup: false } as SetLog],
};
const weight = (kg: number): BodyWeightLog => ({ id: 'w', userId: 'u', loggedOn: '2026-10-01', weightKg: kg, createdAt: '', updatedAt: '', deletedAt: null });

beforeEach(() => useProfileStore.setState(useProfileStore.getInitialState()));

describe('rankChangesForSummary', () => {
  it('con sexo y peso corporal devuelve los rangos que subieron, con el nombre del ejercicio', () => {
    useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, sex: 'male' }, bodyWeights: [weight(80)] });
    expect(rankChangesForSummary({ [BANCA]: [past] }, saved, exercises)).toEqual([
      { exerciseName: 'Press de banca con barra', fromTierIndex: 3, toTierIndex: 4 },
    ]);
  });

  it('sin sexo o sin peso corporal no muestra nada', () => {
    expect(rankChangesForSummary({ [BANCA]: [past] }, saved, exercises)).toEqual([]);
    useProfileStore.setState({ profile: { ...useProfileStore.getState().profile, sex: 'male' } });
    expect(rankChangesForSummary({ [BANCA]: [past] }, saved, exercises)).toEqual([]);
  });
});
