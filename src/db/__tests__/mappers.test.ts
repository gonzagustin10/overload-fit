import { mapSetLog, type SetLogRow } from '../mappers';

const row = (isWarmup: 0 | 1, setType: SetLogRow['set_type']): SetLogRow => ({
  id: 's',
  workout_log_id: 'w',
  exercise_id: 'e',
  routine_exercise_id: null,
  set_number: 1,
  weight_kg: 40,
  reps: 8,
  is_completed: 1,
  is_warmup: isWarmup,
  set_type: setType,
  rpe: null,
  completed_at: null,
  grip: null,
  grip_width: null,
  created_at: '',
  updated_at: '',
  deleted_at: null,
  sync_status: 'synced',
});

describe('mapSetLog: tipo de serie', () => {
  it('usa set_type cuando es coherente con is_warmup', () => {
    expect(mapSetLog(row(0, 'drop')).setType).toBe('drop');
    expect(mapSetLog(row(1, 'warmup'))).toMatchObject({ setType: 'warmup', isWarmup: true });
  });

  it('una versión anterior de la app solo actualiza is_warmup: manda is_warmup', () => {
    // Marcó calentamiento: set_type quedó en el default.
    expect(mapSetLog(row(1, 'normal')).setType).toBe('warmup');
    // Desmarcó calentamiento: set_type quedó en 'warmup'.
    expect(mapSetLog(row(0, 'warmup')).setType).toBe('normal');
  });
});

describe('mapSetLog: agarre', () => {
  it('lee el agarre guardado', () => {
    expect(mapSetLog({ ...row(0, 'normal'), grip: 'supinated', grip_width: 'wide' })).toMatchObject({
      grip: 'supinated',
      gripWidth: 'wide',
    });
  });

  it('las filas anteriores (NULL) quedan sin agarre', () => {
    expect(mapSetLog(row(0, 'normal'))).toMatchObject({ grip: null, gripWidth: null });
  });

  it('un valor que esta versión no conoce se trata como sin agarre en vez de romper', () => {
    expect(mapSetLog({ ...row(0, 'normal'), grip: 'hook', grip_width: 'huge' })).toMatchObject({ grip: null, gripWidth: null });
  });
});
