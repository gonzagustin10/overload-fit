import { getRepositories, type Repositories } from '../../db/repositories';
import { createRepositories } from '../../db/repositories/createRepositories';
import { createTestDatabase } from '../../db/testing/createTestDatabase';
import { useAuthStore } from '../useAuthStore';
import { useProfileStore } from '../useProfileStore';
import {
  DEFAULT_EXERCISE_CONFIG,
  getDraftValidationError,
  useRoutineStore,
  type RoutineDraft,
} from '../useRoutineStore';

jest.mock('../../db/repositories', () => ({ getRepositories: jest.fn() }));
jest.mock('../../utils/uuid', () => ({
  generateId: () => (require('node:crypto') as typeof import('node:crypto')).randomUUID(),
}));

const USER = '11111111-1111-4111-8111-111111111111';
const PRESS_INCLINADO = '00000000-0000-4000-8000-000000000002';
const JALON = '00000000-0000-4000-8000-000000000007';
const REMO_GIRONDA = '00000000-0000-4000-8000-000000000009';
const SENTADILLA = '00000000-0000-4000-8000-00000000001b';

let repos: Repositories;

const store = () => useRoutineStore.getState();

function requireDraft(): RoutineDraft {
  const draft = store().routineDraft;
  if (!draft) throw new Error('no hay borrador');
  return draft;
}

const dayId = (index: number): string => requireDraft().days[index]?.id ?? '';
const exerciseIdsOf = (index: number) => requireDraft().days[index]?.exercises.map((e) => e.exerciseId);

beforeEach(() => {
  const db = createTestDatabase();
  repos = createRepositories(db);
  jest.mocked(getRepositories).mockResolvedValue(repos);
  useAuthStore.setState({ user: { id: USER, email: null, displayName: null, isLocal: false }, currentUserId: USER });
  useRoutineStore.setState(useRoutineStore.getInitialState());
});

describe('Paso 1: startRoutineDraft', () => {
  it('genera los días de la plantilla con IDs estables y nombre por defecto', () => {
    store().startRoutineDraft('upper_lower_4');

    const draft = requireDraft();
    expect(draft).toMatchObject({ name: 'Torso / Pierna', template: 'upper_lower_4' });
    expect(draft.days.map((d) => d.name)).toEqual(['Torso A', 'Pierna A', 'Torso B', 'Pierna B']);
    expect(new Set(draft.days.map((d) => d.id)).size).toBe(4);
    expect(draft.days.every((d) => d.exercises.length === 0)).toBe(true);
  });

  it('la primera rutina del usuario queda activa por defecto; las siguientes no', async () => {
    store().startRoutineDraft('full_body_3');
    expect(requireDraft().isActive).toBe(true);

    store().addExerciseToDraft(dayId(0), SENTADILLA);
    await store().saveCurrentDraft();

    store().startRoutineDraft('push_pull_legs_3');
    expect(requireDraft().isActive).toBe(false);
  });

  it('para un split personalizado usa los nombres elegidos', () => {
    store().startRoutineDraft('custom', ['Lunes', ' ', 'Jueves']);
    expect(requireDraft().days.map((d) => d.name)).toEqual(['Lunes', 'Jueves']);
    expect(() => store().startRoutineDraft('custom', [])).toThrow('al menos un día');
  });

  it('permite personalizar el nombre del split', () => {
    store().startRoutineDraft('upper_lower_4');
    store().updateDraftDetails({ name: 'Mi Torso/Pierna' });
    expect(requireDraft().name).toBe('Mi Torso/Pierna');
  });
});

describe('Paso 2: ejercicios por día', () => {
  beforeEach(() => store().startRoutineDraft('upper_lower_4'));

  it('agrega ejercicios con la configuración por defecto o la indicada', () => {
    store().addExerciseToDraft(dayId(0), PRESS_INCLINADO);
    store().addExerciseToDraft(dayId(0), JALON, { targetSets: 4, repRangeMin: 6, repRangeMax: 8, restSeconds: 120 });

    const [press, jalon] = requireDraft().days[0]?.exercises ?? [];
    expect(press).toMatchObject({ exerciseId: PRESS_INCLINADO, ...DEFAULT_EXERCISE_CONFIG });
    expect(jalon).toMatchObject({ exerciseId: JALON, targetSets: 4, repRangeMin: 6, repRangeMax: 8, restSeconds: 120 });
    expect(press?.id).toBeTruthy();
    // Los demás días no se tocan.
    expect(exerciseIdsOf(1)).toEqual([]);
  });

  it('no permite repetir un ejercicio en el mismo día, pero sí en otro', () => {
    store().addExerciseToDraft(dayId(0), PRESS_INCLINADO);
    expect(() => store().addExerciseToDraft(dayId(0), PRESS_INCLINADO)).toThrow('ya está en "Torso A"');
    store().addExerciseToDraft(dayId(2), PRESS_INCLINADO);
    expect(exerciseIdsOf(2)).toEqual([PRESS_INCLINADO]);
  });

  it('actualiza la configuración de forma inmutable', () => {
    store().addExerciseToDraft(dayId(0), PRESS_INCLINADO);
    const before = requireDraft();

    store().updateExerciseInDraft(dayId(0), PRESS_INCLINADO, { targetSets: 5, restSeconds: 60 });

    const after = requireDraft();
    expect(after).not.toBe(before);
    expect(before.days[0]?.exercises[0]?.targetSets).toBe(3);
    expect(after.days[0]?.exercises[0]).toMatchObject({ targetSets: 5, restSeconds: 60 });
    expect(after.days[1]).toBe(before.days[1]);
  });

  it('reordena y elimina ejercicios', () => {
    for (const id of [PRESS_INCLINADO, JALON, REMO_GIRONDA]) store().addExerciseToDraft(dayId(0), id);

    store().moveExerciseInDraft(dayId(0), REMO_GIRONDA, -1);
    expect(exerciseIdsOf(0)).toEqual([PRESS_INCLINADO, REMO_GIRONDA, JALON]);

    store().moveExerciseInDraft(dayId(0), PRESS_INCLINADO, -1); // ya es el primero
    store().moveExerciseInDraft(dayId(0), JALON, 1); // ya es el último
    expect(exerciseIdsOf(0)).toEqual([PRESS_INCLINADO, REMO_GIRONDA, JALON]);

    store().removeExerciseFromDraft(dayId(0), REMO_GIRONDA);
    expect(exerciseIdsOf(0)).toEqual([PRESS_INCLINADO, JALON]);
  });

  it('renombra, agrega y elimina días (y pasa a split personalizado)', () => {
    store().renameDraftDay(dayId(0), 'Torso pesado');
    const newDayId = store().addDayToDraft();

    let draft = requireDraft();
    expect(draft.days.map((d) => d.name)).toEqual(['Torso pesado', 'Pierna A', 'Torso B', 'Pierna B', 'Día 5']);
    expect(draft.days[4]?.id).toBe(newDayId);
    expect(draft.template).toBe('custom');

    store().removeDayFromDraft(dayId(1));
    draft = requireDraft();
    expect(draft.days.map((d) => d.name)).toEqual(['Torso pesado', 'Torso B', 'Pierna B', 'Día 5']);
  });

  it('respeta los límites de días (1 a 7)', () => {
    store().addDayToDraft();
    store().addDayToDraft();
    store().addDayToDraft();
    expect(() => store().addDayToDraft()).toThrow('hasta 7 días');

    while (requireDraft().days.length > 1) store().removeDayFromDraft(dayId(0));
    expect(() => store().removeDayFromDraft(dayId(0))).toThrow('al menos un día');
  });
});

describe('Validación y guardado', () => {
  it('exige al menos un ejercicio en algún día', async () => {
    store().startRoutineDraft('upper_lower_4');
    expect(getDraftValidationError(requireDraft())).toMatch('al menos un ejercicio');
    await expect(store().saveCurrentDraft()).rejects.toThrow('al menos un ejercicio');
    expect(await repos.routines.getAll(USER)).toEqual([]);

    store().addExerciseToDraft(dayId(1), SENTADILLA);
    expect(getDraftValidationError(requireDraft())).toBeNull();
  });

  it('detecta nombres vacíos y rangos inválidos', () => {
    store().startRoutineDraft('upper_lower_4');
    store().addExerciseToDraft(dayId(0), PRESS_INCLINADO, { repRangeMin: 10, repRangeMax: 8 });
    expect(getDraftValidationError(requireDraft())).toMatch('rangos de repeticiones de "Torso A"');

    store().updateDraftDetails({ name: '  ' });
    expect(getDraftValidationError(requireDraft())).toMatch('nombre a la rutina');
  });

  it('guarda en SQLite, refresca las rutinas y limpia el borrador', async () => {
    store().startRoutineDraft('upper_lower_4');
    store().updateDraftDetails({ name: 'Mi rutina' });
    store().addExerciseToDraft(dayId(0), PRESS_INCLINADO, { targetSets: 4 });
    store().addExerciseToDraft(dayId(0), JALON);
    store().addExerciseToDraft(dayId(1), SENTADILLA);

    const saved = await store().saveCurrentDraft();

    expect(store().routineDraft).toBeNull();
    expect(store().allSplits.map((s) => s.id)).toEqual([saved.id]);
    expect(store().activeSplit?.id).toBe(saved.id);

    const persisted = await repos.routines.getById(saved.id, USER);
    expect(persisted?.name).toBe('Mi rutina');
    expect(persisted?.days).toHaveLength(4);
    expect(persisted?.days[0]?.exercises.map((e) => [e.exercise.name, e.targetSets])).toEqual([
      ['Press inclinado con mancuernas', 4],
      ['Jalón al pecho', 3],
    ]);
  });

  it('edita una rutina guardada y persiste los cambios', async () => {
    store().startRoutineDraft('upper_lower_4');
    store().addExerciseToDraft(dayId(0), PRESS_INCLINADO);
    store().addExerciseToDraft(dayId(0), JALON);
    const saved = await store().saveCurrentDraft();

    store().editSplit(saved.id);
    expect(requireDraft()).toMatchObject({ id: saved.id, name: saved.name });
    expect(exerciseIdsOf(0)).toEqual([PRESS_INCLINADO, JALON]);

    store().moveExerciseInDraft(dayId(0), JALON, -1);
    store().removeExerciseFromDraft(dayId(0), PRESS_INCLINADO);
    store().addExerciseToDraft(dayId(0), REMO_GIRONDA);
    const edited = await store().saveCurrentDraft();

    expect(edited.id).toBe(saved.id);
    expect(edited.days[0]?.exercises.map((e) => e.exerciseId)).toEqual([JALON, REMO_GIRONDA]);
    expect(await repos.routines.getAll(USER)).toHaveLength(1);
  });

  it('al editar series y rango de reps, la rutina activa (pantalla Entrenar) muestra lo nuevo', async () => {
    store().startRoutineDraft('upper_lower_4');
    store().addExerciseToDraft(dayId(1), SENTADILLA, { targetSets: 3, repRangeMin: 8, repRangeMax: 12 });
    const saved = await store().saveCurrentDraft();

    store().editSplit(saved.id);
    store().updateExerciseInDraft(dayId(1), SENTADILLA, { repRangeMin: 6, repRangeMax: 10 });
    await store().saveCurrentDraft();
    await store().loadActiveSplit();

    expect(store().activeSplit?.days[1]?.exercises[0]).toMatchObject({ targetSets: 3, repRangeMin: 6, repRangeMax: 10 });
  });

  it('una recarga vieja que termina tarde no pisa la rutina recién guardada', async () => {
    store().startRoutineDraft('upper_lower_4');
    store().addExerciseToDraft(dayId(1), SENTADILLA, { repRangeMin: 8, repRangeMax: 12 });
    const saved = await store().saveCurrentDraft();
    const stale = await repos.routines.getAll(USER);

    // Una recarga (p. ej. del sync) arranca antes de guardar y responde después.
    let resolveStale: (value: typeof stale) => void = () => undefined;
    const realGetAll = repos.routines.getAll.bind(repos.routines);
    jest.spyOn(repos.routines, 'getAll').mockImplementationOnce(() => new Promise((r) => (resolveStale = r)));
    const slowLoad = store().loadAllSplits();

    jest.spyOn(repos.routines, 'getAll').mockImplementation(realGetAll);
    store().editSplit(saved.id);
    store().updateExerciseInDraft(dayId(1), SENTADILLA, { repRangeMin: 6, repRangeMax: 10 });
    await store().saveCurrentDraft();

    resolveStale(stale);
    await slowLoad;
    expect(store().activeSplit?.days[1]?.exercises[0]).toMatchObject({ repRangeMin: 6, repRangeMax: 10 });
  });

  it('reordena días y el orden se guarda (Pierna A antes que Torso A)', async () => {
    store().startRoutineDraft('upper_lower_4');
    store().addExerciseToDraft(dayId(0), PRESS_INCLINADO);
    const piernaA = dayId(1);

    store().moveDayInDraft(piernaA, 3);
    expect(requireDraft().days.map((d) => d.name)).toEqual(['Torso A', 'Torso B', 'Pierna B', 'Pierna A']);
    store().moveDayInDraft(piernaA, -5); // se acota al primer lugar
    expect(requireDraft().days.map((d) => d.name)).toEqual(['Pierna A', 'Torso A', 'Torso B', 'Pierna B']);
    expect(requireDraft().template).toBe('upper_lower_4');

    const saved = await store().saveCurrentDraft();
    expect(saved.days.map((d) => d.name)).toEqual(['Pierna A', 'Torso A', 'Torso B', 'Pierna B']);
    expect((await repos.routines.getAll(USER))[0]?.days.map((d) => d.name)).toEqual([
      'Pierna A',
      'Torso A',
      'Torso B',
      'Pierna B',
    ]);
  });

  it('deleteSplit borra la rutina, refresca la lista y conserva el historial', async () => {
    store().startRoutineDraft('upper_lower_4');
    store().addExerciseToDraft(dayId(0), PRESS_INCLINADO);
    const saved = await store().saveCurrentDraft();
    await repos.workouts.saveWorkout(
      {
        splitDayId: saved.days[0]?.id ?? null,
        splitDayName: 'Torso A',
        startedAt: '2026-10-11T10:00:00.000Z',
        finishedAt: '2026-10-11T11:00:00.000Z',
      },
      [{ exerciseId: PRESS_INCLINADO, setNumber: 1, weightKg: 40, reps: 8, isCompleted: true }],
      USER,
    );

    await store().deleteSplit(saved.id);

    expect(store().allSplits).toEqual([]);
    expect(store().activeSplit).toBeNull();
    expect(await repos.routines.getAll(USER)).toEqual([]);
    expect(await repos.workouts.getWorkoutLogs(USER)).toHaveLength(1);
    await expect(store().deleteSplit(saved.id)).rejects.toThrow('no existe');
  });

  it('discardDraft descarta sin guardar', async () => {
    store().startRoutineDraft('full_body_3');
    store().addExerciseToDraft(dayId(0), SENTADILLA);
    store().discardDraft();

    expect(store().routineDraft).toBeNull();
    expect(await repos.routines.getAll(USER)).toEqual([]);
  });

  it('las acciones del borrador fallan si no hay uno abierto', () => {
    expect(() => store().addExerciseToDraft('x', PRESS_INCLINADO)).toThrow('No hay una rutina en edición');
  });
});

describe('startRoutineDraftFromPlan', () => {
  afterEach(() => useProfileStore.setState(useProfileStore.getInitialState()));

  it('arma el borrador con los días y ejercicios del plan y se guarda tal cual', async () => {
    const adaptations = await store().startRoutineDraftFromPlan('torso-pierna-4');

    expect(adaptations).toEqual([]);
    const draft = requireDraft();
    expect(draft).toMatchObject({ name: 'Torso / Pierna', template: 'upper_lower_4', isActive: true });
    expect(draft.days.map((d) => d.name)).toEqual(['Torso A', 'Pierna A', 'Torso B', 'Pierna B']);
    expect(draft.days[0]?.exercises[0]).toMatchObject({ targetSets: 4, repRangeMin: 5, repRangeMax: 8, restSeconds: 150 });
    expect(store().draftBaseline).not.toBeNull();

    const saved = await store().saveCurrentDraft();
    const torsoB = saved.days[2];
    expect(saved.days.map((d) => d.exercises.length)).toEqual([6, 6, 7, 6]);
    // La superserie del plan (curl martillo + press francés) se guarda.
    expect(torsoB?.exercises.map((e) => e.supersetGroup)).toEqual([null, null, null, null, null, 1, 1]);
  });

  it('adapta el plan al equipamiento del perfil y avisa qué cambió', async () => {
    const profile = useProfileStore.getState().profile;
    useProfileStore.setState({ profile: { ...profile, trainingLocation: 'home_dumbbells' } });

    const adaptations = await store().startRoutineDraftFromPlan('torso-pierna-4');

    expect(adaptations.length).toBeGreaterThan(0);
    const names = await Promise.all(
      requireDraft().days.flatMap((d) => d.exercises.map(async (e) => (await repos.exercises.getById(e.exerciseId))?.equipment)),
    );
    expect(names.every((equipment) => equipment === 'dumbbell' || equipment === 'bodyweight')).toBe(true);
  });

  it('un plan que no existe falla sin tocar el borrador', async () => {
    await expect(store().startRoutineDraftFromPlan('no-existe')).rejects.toThrow('no existe');
    expect(store().routineDraft).toBeNull();
  });
});
