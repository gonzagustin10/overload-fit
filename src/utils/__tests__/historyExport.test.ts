import type { WorkoutDetail } from '../../types/types';
import { buildHistoryCsv, escapeCsvField } from '../historyExport';
import { parseCsv } from '../csv';

const set = (over: object) => ({ setNumber: 1, setType: 'normal', weightKg: 100, reps: 5, rpe: null, isCompleted: true, ...over });

const workout = {
  startedAt: '2026-11-01T10:00:00.000Z',
  splitDayName: 'Torso, A',
  exercises: [
    {
      exercise: { name: 'Press "banca"' },
      sets: [set({}), set({ setNumber: 2, weightKg: 45.36, rpe: 8.5 }), set({ setNumber: 3, isCompleted: false })],
    },
  ],
} as unknown as WorkoutDetail;

describe('escapeCsvField', () => {
  it('escapa comas y comillas', () => {
    expect(escapeCsvField('a,b')).toBe('"a,b"');
    expect(escapeCsvField('di "x"')).toBe('"di ""x"""');
    expect(escapeCsvField('simple')).toBe('simple');
  });
});

describe('buildHistoryCsv', () => {
  it('una fila por serie completada, con unidad', () => {
    const rows = parseCsv(buildHistoryCsv([workout], 'kg'));
    expect(rows).toHaveLength(3);
    expect(rows[1]).toEqual(['2026-11-01T10:00:00.000Z', 'Torso, A', 'Press "banca"', '1', 'normal', '100', 'kg', '5', '', '', '']);
    expect(rows[2]?.[8]).toBe('8.5');
  });
  it('convierte a lb', () => {
    const rows = parseCsv(buildHistoryCsv([workout], 'lb'));
    expect(rows[1]?.[5]).toBe('220.5');
    expect(rows[1]?.[6]).toBe('lb');
  });
  it('agrega el agarre y el ancho al final de cada fila', () => {
    const withGrip = {
      ...workout,
      exercises: [{ ...workout.exercises[0], sets: [set({ grip: 'supinated', gripWidth: 'wide' }), set({ setNumber: 2, grip: 'pronated' })] }],
    } as unknown as WorkoutDetail;
    const rows = parseCsv(buildHistoryCsv([withGrip], 'kg'));
    expect(rows[0]?.slice(-2)).toEqual(['Agarre', 'Ancho de agarre']);
    expect(rows[1]?.slice(-2)).toEqual(['Supino', 'Ancho']);
    expect(rows[2]?.slice(-2)).toEqual(['Prono', '']);
  });
  it('sin entrenamientos solo trae el encabezado', () => {
    expect(buildHistoryCsv([], 'kg').split('\n')).toHaveLength(1);
  });
});
