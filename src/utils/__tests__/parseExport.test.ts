import { detectSource, parseExport } from '../import/parseExport';
import { ImportFormatError } from '../import/types';

// Formato de Strong tomado de un ejemplo público (el que importa la propia app Hevy): separado
// por punto y coma, todo entre comillas, con "Rest Timer" y series de calentamiento (W).
const STRONG = `"Workout #";"Date";"Workout Name";"Duration (sec)";"Exercise Name";"Set Order";"Weight (kg)";"Reps";"RPE";"Distance (meters)";"Seconds";"Notes";"Workout Notes"
"1";"2025-04-29 12:00:00";"Chest and Triceps";"3600";"Bench Press (Barbell)";"W";"60.0";"10";"";"";"";"";"Buen día"
"1";"2025-04-29 12:00:00";"Chest and Triceps";"3600";"Bench Press (Barbell)";"1";"100.0";"8";"8.5";"";"";"";"Buen día"
"1";"2025-04-29 12:00:00";"Chest and Triceps";"3600";"Bench Press (Barbell)";"2";"100,5";"7";"";"";"";"";"Buen día"
"1";"2025-04-29 12:00:00";"Chest and Triceps";"3600";"Bench Press (Barbell)";"Rest Timer";"";"";"";"";"90";"";"Buen día"
"1";"2025-04-29 12:00:00";"Chest and Triceps";"3600";"Plank";"1";"0";"0";"";"";"45";"";"Buen día"
"1";"2025-04-29 12:00:00";"Chest and Triceps";"3600";"Running";"1";"0";"0";"";"5000";"1500";"";"Buen día"
"2";"2025-05-01 18:30:00";"Legs";"2700";"Squat (Barbell)";"1";"140";"5";"";"";"";"";""
"2";"2025-05-01 18:30:00";"Legs";"2700";"Squat (Barbell)";"D";"100";"8";"";"";"";"";""
"3";"fecha rota";"Legs";"2700";"Squat (Barbell)";"1";"140";"5";"";"";"";"";""`;

// Formato de Hevy según la descripción de un lector de terceros (14 columnas; sesiones agrupadas
// por título + inicio + fin). No se pudo contrastar con un archivo real: por eso el lector es tolerante.
const HEVY = `title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe
"Torso A","20 Mar 2023, 10:56","20 Mar 2023, 12:01","Sin dolor","Bench Press (Barbell)",,,0,warmup,40,10,,,
"Torso A","20 Mar 2023, 10:56","20 Mar 2023, 12:01","Sin dolor","Bench Press (Barbell)",,,1,normal,80,8,,,8
"Torso A","20 Mar 2023, 10:56","20 Mar 2023, 12:01","Sin dolor","Bench Press (Barbell)",,,2,failure,80,6,,,10
"Torso A","20 Mar 2023, 10:56","20 Mar 2023, 12:01","Sin dolor","Plank",,,0,normal,,,,60,
"Torso A","20 Mar 2023, 10:56","20 Mar 2023, 12:01","Sin dolor","Cycling",,,0,normal,,,12.5,1800,
"Piernas","22 Mar 2023, 09:00","22 Mar 2023, 09:50",,"Squat (Barbell)",,,0,dropset,100,12,,,
"Piernas","22 Mar 2023, 09:00","22 Mar 2023, 09:50",,"Squat (Barbell)",,,1,normal,150,"4",,,`;

const kg = { weightUnit: 'kg' } as const;

describe('detectSource', () => {
  it('reconoce cada app por sus encabezados', () => {
    expect(detectSource(['title', 'start_time', 'exercise_title', 'reps'])).toBe('hevy');
    expect(detectSource(['date', 'workout name', 'exercise name', 'set order'])).toBe('strong');
    expect(detectSource(['fecha', 'ejercicio'])).toBeNull();
  });
});

describe('Strong', () => {
  const parsed = parseExport(STRONG, kg);

  it('agrupa las filas en sesiones y los ejercicios en el orden del archivo', () => {
    expect(parsed.source).toBe('strong');
    expect(parsed.workouts.map((w) => [w.title, w.exercises.map((e) => e.name)])).toEqual([
      ['Chest and Triceps', ['Bench Press (Barbell)', 'Plank']],
      ['Legs', ['Squat (Barbell)']],
    ]);
    expect(parsed.workouts[0]).toMatchObject({ notes: 'Buen día' });
  });

  it('interpreta W, números y D como tipos de serie, con coma decimal y RPE', () => {
    const bench = parsed.workouts[0]?.exercises[0]?.sets;
    expect(bench).toEqual([
      { setType: 'warmup', weightKg: 60, reps: 10, rpe: null },
      { setType: 'normal', weightKg: 100, reps: 8, rpe: 8.5 },
      { setType: 'normal', weightKg: 100.5, reps: 7, rpe: null },
    ]);
    expect(parsed.workouts[1]?.exercises[0]?.sets.map((s) => s.setType)).toEqual(['normal', 'drop']);
  });

  it('usa los segundos como repeticiones en ejercicios por tiempo y descarta el cardio y el Rest Timer', () => {
    expect(parsed.workouts[0]?.exercises[1]?.sets).toEqual([{ setType: 'normal', weightKg: 0, reps: 45, rpe: null }]);
    expect(parsed.warnings).toMatchObject({ distanceOnlySets: 1, unreadableRows: 1, invalidSets: 0 });
  });

  it('calcula el fin con la duración y conserva el inicio como hora local', () => {
    const workout = parsed.workouts[0];
    expect(new Date(workout?.startedAt ?? '')).toEqual(new Date(2025, 3, 29, 12, 0, 0));
    expect(Date.parse(workout?.finishedAt ?? '') - Date.parse(workout?.startedAt ?? '')).toBe(3600_000);
    expect(parsed.weightUnitAsked).toBe(false);
  });

  it('si el archivo no dice la unidad, usa la elegida y lo avisa', () => {
    const csv = 'Date,Workout Name,Exercise Name,Set Order,Weight,Reps\n2025-04-29 12:00:00,Push,Bench Press (Barbell),1,225,5';
    const inLb = parseExport(csv, { weightUnit: 'lb' });
    expect(inLb.weightUnitAsked).toBe(true);
    expect(inLb.workouts[0]?.exercises[0]?.sets[0]?.weightKg).toBe(102.06);
    expect(parseExport(csv, kg).workouts[0]?.exercises[0]?.sets[0]?.weightKg).toBe(225);
  });

  it('con la unidad en el encabezado, esa manda', () => {
    const csv = '"Date";"Workout Name";"Exercise Name";"Set Order";"Weight (lb)";"Reps"\n"2025-04-29 12:00:00";"Push";"Press";"1";"100";"5"';
    const result = parseExport(csv, kg);
    expect(result.weightUnitAsked).toBe(false);
    expect(result.workouts[0]?.exercises[0]?.sets[0]?.weightKg).toBe(45.36);
  });
});

describe('Hevy', () => {
  const parsed = parseExport(HEVY, kg);

  it('agrupa por título, inicio y fin, y lee tipos de serie, RPE y notas', () => {
    expect(parsed.source).toBe('hevy');
    expect(parsed.workouts).toHaveLength(2);
    const [torso, piernas] = parsed.workouts;
    expect(torso).toMatchObject({ title: 'Torso A', notes: 'Sin dolor' });
    expect(torso?.exercises[0]?.sets).toEqual([
      { setType: 'warmup', weightKg: 40, reps: 10, rpe: null },
      { setType: 'normal', weightKg: 80, reps: 8, rpe: 8 },
      { setType: 'failure', weightKg: 80, reps: 6, rpe: 10 },
    ]);
    expect(piernas?.exercises[0]?.sets.map((s) => s.setType)).toEqual(['drop', 'normal']);
    expect(piernas?.notes).toBeNull();
  });

  it('toma el fin del archivo, los segundos como repeticiones y descarta el cardio', () => {
    const torso = parsed.workouts[0];
    expect(new Date(torso?.startedAt ?? '')).toEqual(new Date(2023, 2, 20, 10, 56));
    expect(new Date(torso?.finishedAt ?? '')).toEqual(new Date(2023, 2, 20, 12, 1));
    expect(torso?.exercises[1]).toEqual({ name: 'Plank', sets: [{ setType: 'normal', weightKg: 0, reps: 60, rpe: null }] });
    expect(torso?.exercises.map((e) => e.name)).not.toContain('Cycling');
    expect(parsed.warnings.distanceOnlySets).toBe(1);
  });

  it('convierte libras si el archivo trae weight_lbs', () => {
    const csv =
      'title,start_time,end_time,exercise_title,set_type,weight_lbs,reps\nPush,"1 Jan 2024, 10:00","1 Jan 2024, 11:00",Press,normal,135,5';
    expect(parseExport(csv, kg).workouts[0]?.exercises[0]?.sets[0]?.weightKg).toBe(61.23);
  });
});

describe('errores de formato', () => {
  const failure = (text: string, expected?: 'hevy' | 'strong') => {
    try {
      parseExport(text, kg, expected);
    } catch (error) {
      return error instanceof ImportFormatError ? error.code : 'otro';
    }
    return null;
  };

  it('distingue archivo vacío, formato desconocido, app equivocada y sin sesiones', () => {
    expect(failure('')).toBe('empty');
    expect(failure('a,b\n')).toBe('empty');
    expect(failure('fecha,ejercicio\n1,2')).toBe('unknown_format');
    expect(failure(STRONG, 'hevy')).toBe('unknown_format');
    expect(failure(HEVY, 'strong')).toBe('unknown_format');
    expect(failure('Date,Workout Name,Exercise Name,Set Order,Weight (kg),Reps\n2025-01-01 10:00:00,A,B,Rest Timer,,')).toBe('no_workouts');
  });
});
