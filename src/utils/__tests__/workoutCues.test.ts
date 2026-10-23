import { fromDisplayWeight } from '../units';
import { restEndCue, restStartCue, spokenDuration } from '../workoutCues';

const set = (setNumber: number, weightKg: number, reps: number, isCompleted = false, setType: 'normal' | 'warmup' = 'normal') => ({
  setNumber,
  weightKg,
  reps,
  isCompleted,
  setType,
});

describe('spokenDuration', () => {
  it('lee minutos y segundos como se dicen', () => {
    expect(spokenDuration(45)).toBe('45 segundos');
    expect(spokenDuration(60)).toBe('1 minuto');
    expect(spokenDuration(90)).toBe('1 minuto 30');
    expect(spokenDuration(180)).toBe('3 minutos');
    expect(restStartCue(120)).toBe('Descanso de 2 minutos.');
  });
});

describe('restEndCue', () => {
  it('anuncia la próxima serie pendiente en el orden de la sesión', () => {
    const exercises = [
      { exercise: { name: 'Press inclinado' }, sets: [set(1, 42.5, 6, true), set(2, 42.5, 6, true)] },
      { exercise: { name: 'Jalón al pecho' }, sets: [set(1, 50, 10, true), set(2, 50, 10)] },
    ];
    expect(restEndCue(exercises, 'kg')).toBe('Fin del descanso. Siguiente: Jalón al pecho, serie 2, 50 kilos por 10.');
  });

  it('dice los decimales con coma, en la unidad del usuario, y los ejercicios sin peso en reps', () => {
    expect(restEndCue([{ exercise: { name: 'Press' }, sets: [set(1, 42.5, 6)] }], 'kg')).toContain('42,5 kilos por 6');
    expect(restEndCue([{ exercise: { name: 'Press' }, sets: [set(1, fromDisplayWeight(135, 'lb'), 5)] }], 'lb')).toContain(
      '135 libras por 5',
    );
    expect(restEndCue([{ exercise: { name: 'Dominadas' }, sets: [set(1, 0, 8)] }], 'kg')).toContain('8 repeticiones');
    expect(restEndCue([{ exercise: { name: 'Press' }, sets: [set(1, 20, 8, false, 'warmup')] }], 'kg')).toContain(
      'Press, calentamiento',
    );
  });

  it('sin series pendientes solo avisa el fin del descanso', () => {
    expect(restEndCue([{ exercise: { name: 'Press' }, sets: [set(1, 40, 8, true)] }], 'kg')).toBe('Fin del descanso.');
  });
});
