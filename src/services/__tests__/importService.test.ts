import { createRepositories } from '../../db/repositories/createRepositories';
import type { Repositories } from '../../db/repositories/createRepositories';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import { analyzeImport, type ImportAnalysis } from '../../utils/import/analyzeImport';
import { createExerciseMatcher } from '../../utils/import/exerciseMatcher';
import { parseExport } from '../../utils/import/parseExport';
import { runImport, type ImportChoice } from '../importService';

jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;
const BANCA = id(1);
const SENTADILLA = id(27);
const PLANCHA = id(41);

const CSV = `"Date";"Workout Name";"Duration (sec)";"Exercise Name";"Set Order";"Weight (kg)";"Reps";"RPE";"Seconds"
"2025-04-29 12:00:00";"Pecho";"3600";"Bench Press (Barbell)";"W";"60";"10";"";""
"2025-04-29 12:00:00";"Pecho";"3600";"Bench Press (Barbell)";"1";"100";"8";"8";""
"2025-04-29 12:00:00";"Pecho";"3600";"Bench Press (Barbell)";"2";"100";"7";"";""
"2025-04-29 12:00:00";"Pecho";"3600";"Zottman Curl";"1";"12";"10";"";""
"2025-04-29 12:00:00";"Pecho";"3600";"Plank";"1";"0";"0";"";"45"
"2025-05-01 18:30:00";"Piernas";"2700";"Squat (Barbell)";"1";"140";"5";"";""
"2025-05-01 18:30:00";"Piernas";"2700";"Squat (Barbell)";"D";"100";"8";"";""
"2025-05-03 09:00:00";"Solo desconocido";"1800";"Cosa Rara";"1";"20";"10";"";""`;

let repos: Repositories;

async function analyze(existing: number[] = []): Promise<ImportAnalysis> {
  const catalog = await repos.exercises.getAll(USER);
  return analyzeImport(parseExport(CSV, { weightUnit: 'kg' }), createExerciseMatcher(catalog), existing);
}

beforeEach(() => {
  repos = createRepositories(createTestDatabase());
});

describe('analyzeImport', () => {
  it('empareja lo conocido y lista lo que hay que resolver, con sugerencias', async () => {
    const analysis = await analyze();

    expect(analysis.totals).toMatchObject({ workouts: 3, exercises: 5, sets: 8 });
    expect([...analysis.matched.entries()].sort()).toEqual(
      [
        ['Bench Press (Barbell)', BANCA],
        ['Plank', PLANCHA],
        ['Squat (Barbell)', SENTADILLA],
      ].sort(),
    );
    expect(analysis.unmatched.map((u) => [u.name, u.setCount, u.workoutCount])).toEqual([
      ['Cosa Rara', 1, 1],
      ['Zottman Curl', 1, 1],
    ]);
    expect(analysis.unmatched.find((u) => u.name === 'Zottman Curl')?.suggestions.map((e) => e.name)).toContain(
      'Curl de bíceps con mancuernas',
    );
    expect(analysis.duplicateCount).toBe(0);
  });

  it('deja afuera las sesiones que ya están en el historial (por hora de inicio)', async () => {
    const analysis = await analyze([new Date(2025, 3, 29, 12, 2).getTime()]); // 2 min de diferencia

    expect(analysis.duplicateCount).toBe(1);
    expect(analysis.workouts.map((w) => w.title)).toEqual(['Piernas', 'Solo desconocido']);
    // Zottman Curl solo estaba en la sesión duplicada: ya no hay que resolverlo.
    expect(analysis.unmatched.map((u) => u.name)).toEqual(['Cosa Rara']);
  });
});

describe('runImport', () => {
  const choices: Record<string, ImportChoice> = {
    'Zottman Curl': { kind: 'catalog', exerciseId: id(19) },
    'Cosa Rara': { kind: 'create', muscleGroup: 'core', equipment: 'other' },
  };

  it('guarda las sesiones con sus series, tipos, RPE y orden, y crea los ejercicios propios', async () => {
    const analysis = await analyze();
    const progress: number[] = [];

    const summary = await runImport({
      repos,
      userId: USER,
      analysis,
      choices,
      onProgress: (p) => progress.push(p.workoutsDone),
    });

    expect(summary).toMatchObject({
      importedWorkouts: 3,
      importedSets: 8,
      createdExercises: 1,
      emptyWorkouts: 0,
      skippedSets: 0,
      failedWorkouts: 0,
      cancelled: false,
    });
    expect(progress).toEqual([1, 2, 3]);

    const history = await repos.workouts.getWorkoutLogs(USER, 10);
    expect(history.map((w) => w.splitDayName)).toEqual(['Solo desconocido', 'Piernas', 'Pecho']);

    const pecho = history[2];
    expect(pecho?.startedAt).toBe(new Date(2025, 3, 29, 12, 0, 0).toISOString());
    expect(pecho?.exercises.map((g) => g.exercise.name)).toEqual([
      'Press de banca con barra',
      'Curl de bíceps con mancuernas',
      'Plancha',
    ]);
    const bench = pecho?.exercises[0]?.sets;
    expect(bench?.map((s) => [s.setNumber, s.setType, s.isWarmup, s.weightKg, s.reps, s.rpe])).toEqual([
      [1, 'warmup', true, 60, 10, null],
      [2, 'normal', false, 100, 8, 8],
      [3, 'normal', false, 100, 7, null],
    ]);
    expect(pecho?.exercises[2]?.sets[0]).toMatchObject({ reps: 45, weightKg: 0 });
    // Las series quedan completadas, en orden y dentro de la sesión.
    const times = (pecho?.exercises.flatMap((g) => g.sets) ?? []).map((s) => s.completedAt ?? '');
    expect(times.every((t) => t >= (pecho?.startedAt ?? ''))).toBe(true);
    expect([...times].sort()).toEqual(times);
    expect(pecho?.finishedAt && pecho.finishedAt >= (times[times.length - 1] ?? '')).toBe(true);

    expect(history[1]?.exercises[0]?.sets.map((s) => s.setType)).toEqual(['normal', 'drop']);
    const created = (await repos.exercises.getAll(USER)).find((e) => e.name === 'Cosa Rara');
    expect(created).toMatchObject({ isCustom: true, muscleGroup: 'core', equipment: 'other', userId: USER });
  });

  it('todo queda pendiente de sincronizar y alimenta la progresión', async () => {
    await runImport({ repos, userId: USER, analysis: await analyze(), choices });

    const last = await repos.workouts.getLastSessionForExercise(SENTADILLA, USER);
    expect(last?.sets.map((s) => [s.weightKg, s.reps])).toEqual([
      [140, 5],
      [100, 8],
    ]);
    const starts = await repos.workouts.getWorkoutStartTimes(USER);
    expect(starts).toHaveLength(3);
  });

  it('importar de nuevo no duplica nada', async () => {
    await runImport({ repos, userId: USER, analysis: await analyze(), choices });

    const existing = (await repos.workouts.getWorkoutStartTimes(USER)).map((iso) => Date.parse(iso));
    const second = await analyze(existing);
    expect(second.duplicateCount).toBe(3);
    expect(second.totals.workouts).toBe(0);
    const summary = await runImport({ repos, userId: USER, analysis: second, choices });
    expect(summary.importedWorkouts).toBe(0);
    expect(await repos.workouts.getWorkoutLogs(USER, 10)).toHaveLength(3);
  });

  it('sin elegir nada, los ejercicios sin resolver se omiten y las sesiones vacías no se guardan', async () => {
    const summary = await runImport({ repos, userId: USER, analysis: await analyze(), choices: {} });

    expect(summary).toMatchObject({
      importedWorkouts: 2,
      importedSets: 6,
      emptyWorkouts: 1,
      skippedSets: 1,
      createdExercises: 0,
    });
    expect(summary.skippedExercises.sort()).toEqual(['Cosa Rara', 'Zottman Curl']);
  });

  it('reutiliza el ejercicio propio si ya existe con ese nombre', async () => {
    await repos.exercises.createCustom({ name: 'Cosa Rara', muscleGroup: 'back', equipment: 'cable' }, USER);

    const summary = await runImport({ repos, userId: USER, analysis: await analyze(), choices });

    expect(summary.createdExercises).toBe(0);
    expect((await repos.exercises.getAll(USER)).filter((e) => e.name === 'Cosa Rara')).toHaveLength(1);
  });

  it('se puede cancelar: lo ya guardado queda', async () => {
    let done = 0;
    const summary = await runImport({
      repos,
      userId: USER,
      analysis: await analyze(),
      choices,
      onProgress: () => (done += 1),
      isCancelled: () => done >= 1,
    });

    expect(summary).toMatchObject({ cancelled: true, importedWorkouts: 1 });
    expect(await repos.workouts.getWorkoutLogs(USER, 10)).toHaveLength(1);
  });

  it('si una sesión falla, sigue con las demás y cuenta el error', async () => {
    const original = repos.workouts.saveWorkout.bind(repos.workouts);
    let calls = 0;
    jest.spyOn(repos.workouts, 'saveWorkout').mockImplementation(async (...args) => {
      calls += 1;
      if (calls === 2) throw new Error('disco lleno');
      return original(...args);
    });

    const summary = await runImport({ repos, userId: USER, analysis: await analyze(), choices });

    expect(summary).toMatchObject({ importedWorkouts: 2, failedWorkouts: 1, firstError: 'disco lleno' });
  });
});
