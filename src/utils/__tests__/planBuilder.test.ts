import { PLAN_TEMPLATES, getPlanTemplate } from '../../data/planTemplates';
import { availableEquipment } from '../../data/trainingConstraints';
import { SEED_EXERCISES } from '../../db/seedExercises';
import type { Exercise, Injury } from '../../types/types';
import { buildPlan } from '../planBuilder';
import { SPLIT_TEMPLATES } from '../splitTemplates';
import { isLinkedWithNext } from '../supersets';

const NOW = '2026-10-23T10:00:00.000Z';
const catalog: Exercise[] = SEED_EXERCISES.map((e) => ({
  ...e,
  userId: null,
  isCustom: false,
  createdAt: NOW,
  updatedAt: NOW,
  deletedAt: null,
}));
const byId = new Map(catalog.map((e) => [e.id, e]));
const nameOf = (exerciseId: string) => byId.get(exerciseId)?.name ?? exerciseId;
const plan = (id: string) => {
  const found = getPlanTemplate(id);
  if (!found) throw new Error(`falta el plan ${id}`);
  return found;
};

describe('planes predefinidos: datos', () => {
  it('hay entre 8 y 10 planes con identificadores únicos', () => {
    expect(PLAN_TEMPLATES.length).toBeGreaterThanOrEqual(8);
    expect(PLAN_TEMPLATES.length).toBeLessThanOrEqual(10);
    expect(new Set(PLAN_TEMPLATES.map((p) => p.id)).size).toBe(PLAN_TEMPLATES.length);
  });

  it.each(PLAN_TEMPLATES.map((p) => [p.id, p] as const))('%s: todos los ejercicios existen y los números son válidos', (_id, p) => {
    for (const day of p.days) {
      expect(day.exercises.length).toBeGreaterThan(0);
      const ids = day.exercises.map((e) => e.exerciseId);
      expect(new Set(ids).size).toBe(ids.length); // sin repetidos en el día
      for (const e of day.exercises) {
        expect(byId.has(e.exerciseId)).toBe(true);
        expect(e.sets).toBeGreaterThanOrEqual(1);
        expect(e.sets).toBeLessThanOrEqual(20);
        expect(e.repRangeMin).toBeGreaterThanOrEqual(1);
        expect(e.repRangeMax).toBeGreaterThanOrEqual(e.repRangeMin);
        expect(e.repRangeMax).toBeLessThanOrEqual(50); // máximo del editor
        expect(e.restSeconds).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it.each(PLAN_TEMPLATES.map((p) => [p.id, p] as const))('%s: coincide con la estructura que declara', (_id, p) => {
    if (p.template !== 'custom') {
      expect(p.days.map((d) => d.name)).toEqual([...SPLIT_TEMPLATES[p.template].dayNames]);
    }
    expect(p.daysPerWeek).toBeGreaterThanOrEqual(p.days.length > 3 ? p.days.length : 1);
    expect(p.days.length).toBeLessThanOrEqual(7);
  });

  it.each(PLAN_TEMPLATES.map((p) => [p.id, p] as const))('%s: se puede hacer con el equipamiento para el que fue pensado', (_id, p) => {
    const equipment = availableEquipment(p.designedFor);
    const built = buildPlan(p, catalog, { trainingLocation: p.designedFor, injuries: [] });
    expect(built.adaptations).toEqual([]);
    for (const day of p.days) {
      for (const e of day.exercises) expect(equipment.has(byId.get(e.exerciseId)?.equipment ?? 'other')).toBe(true);
    }
  });

  it('las superseries de los planes son consecutivas', () => {
    for (const p of PLAN_TEMPLATES) {
      for (const day of p.days) {
        day.exercises.forEach((e, i) => {
          if (e.supersetGroup !== undefined) {
            expect(isLinkedWithNext(day.exercises, i) || isLinkedWithNext(day.exercises, i - 1)).toBe(true);
          }
        });
      }
    }
  });
});

describe('buildPlan', () => {
  it('con el equipamiento del plan no cambia nada y conserva series, reps y descansos', () => {
    const built = buildPlan(plan('torso-pierna-4'), catalog, { trainingLocation: 'commercial_gym', injuries: [] });
    expect(built.adaptations).toEqual([]);
    expect(built.days.map((d) => d.name)).toEqual(['Torso A', 'Pierna A', 'Torso B', 'Pierna B']);
    expect(built.days[0]?.exercises[0]).toEqual({
      exerciseId: plan('torso-pierna-4').days[0]?.exercises[0]?.exerciseId,
      targetSets: 4,
      repRangeMin: 5,
      repRangeMax: 8,
      restSeconds: 150,
      supersetGroup: null,
    });
    // La superserie del Torso B (curl martillo + press francés) se conserva.
    expect(built.days[2]?.exercises.map((e) => e.supersetGroup)).toEqual([null, null, null, null, null, 1, 1]);
  });

  it('un plan de gimnasio completo en casa con mancuernas se adapta y avisa qué cambió', () => {
    const built = buildPlan(plan('torso-pierna-4'), catalog, { trainingLocation: 'home_dumbbells', injuries: [] });
    const equipment = availableEquipment('home_dumbbells');

    expect(built.adaptations.length).toBeGreaterThan(0);
    expect(built.adaptations).toContainEqual({ dayName: 'Torso A', from: 'Press de banca con barra', to: 'Press inclinado con mancuernas' });
    for (const day of built.days) {
      expect(day.exercises.length).toBeGreaterThan(0);
      const ids = day.exercises.map((e) => e.exerciseId);
      expect(new Set(ids).size).toBe(ids.length);
      for (const e of day.exercises) expect(equipment.has(byId.get(e.exerciseId)?.equipment ?? 'other')).toBe(true);
    }
    expect(built.adaptations.every((a) => a.to === null || a.to !== a.from)).toBe(true);
  });

  it('quita el ejercicio si no hay ninguna alternativa y repara la superserie', () => {
    const built = buildPlan(plan('torso-pierna-4'), catalog, { trainingLocation: 'bodyweight', injuries: [] });
    const dropped = built.adaptations.filter((a) => a.to === null);
    expect(dropped.length).toBeGreaterThan(0);
    for (const day of built.days) {
      // Ningún grupo de superserie queda con un solo ejercicio.
      const groups = day.exercises.map((e) => e.supersetGroup).filter((g): g is number => g !== null);
      for (const g of new Set(groups)) expect(groups.filter((x) => x === g).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('las lesiones mandan al final a los reemplazos que hay que cuidar', () => {
    const firstExercise = (injuries: Injury[]) => {
      const built = buildPlan(plan('ppl-3'), catalog, { trainingLocation: 'home_dumbbells', injuries });
      return nameOf(built.days[0]?.exercises[0]?.exerciseId ?? '');
    };
    expect(firstExercise([])).toBe('Press de banca con mancuernas');
    // Con una molestia de hombro, el press con mancuernas queda al final: se elige uno que no hay que cuidar.
    expect(firstExercise(['shoulder'])).toBe('Aperturas con mancuernas');
  });
});
