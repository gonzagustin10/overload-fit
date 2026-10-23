import type { SplitTemplateKey, TrainingLocation } from '../types/types';

/** Mismo formato de ID que el catálogo base (`src/db/seedExercises.ts`). */
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

export interface PlanExercise {
  exerciseId: string;
  sets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number;
  /** Los ejercicios consecutivos con el mismo número se hacen en superserie. */
  supersetGroup?: number;
}

export interface PlanDay {
  name: string;
  exercises: PlanExercise[];
}

export type PlanLevel = 'beginner' | 'intermediate';

export interface PlanTemplate {
  /** Estable: no cambiar una vez publicado. */
  id: string;
  name: string;
  description: string;
  level: PlanLevel;
  /** Dónde está pensado para hacerse; en un lugar con menos equipamiento se adapta. */
  designedFor: TrainingLocation;
  /** Qué estructura guarda la rutina. Solo si coincide exactamente con una plantilla; si no, 'custom'. */
  template: SplitTemplateKey;
  /** Cuántos días por semana se entrena (puede ser mayor a la cantidad de días definidos si se alternan). */
  daysPerWeek: number;
  days: PlanDay[];
}

/** Atajo: ejercicio del catálogo (por su número de ID) con series, rango de reps y descanso en segundos. */
const ex = (
  catalogNumber: number,
  sets: number,
  repRangeMin: number,
  repRangeMax: number,
  restSeconds: number,
  supersetGroup?: number,
): PlanExercise => ({
  exerciseId: id(catalogNumber),
  sets,
  repRangeMin,
  repRangeMax,
  restSeconds,
  ...(supersetGroup !== undefined && { supersetGroup }),
});

// Descansos: básicos pesados 150-180 s, compuestos 90-120 s, aislados 60-75 s.

export const PLAN_TEMPLATES: readonly PlanTemplate[] = [
  {
    id: 'full-body-principiante',
    name: 'Full Body para empezar',
    description: 'Tres días de cuerpo completo con ejercicios simples y pocas series. Ideal para tus primeras semanas.',
    level: 'beginner',
    designedFor: 'commercial_gym',
    template: 'full_body_3',
    daysPerWeek: 3,
    days: [
      {
        name: 'Full Body A',
        exercises: [ex(60, 3, 8, 12, 90), ex(48, 3, 8, 12, 90), ex(7, 3, 8, 12, 90), ex(14, 2, 10, 12, 75), ex(41, 2, 30, 45, 60)],
      },
      {
        name: 'Full Body B',
        exercises: [ex(28, 3, 10, 12, 90), ex(2, 3, 8, 12, 90), ex(9, 3, 8, 12, 90), ex(63, 3, 8, 12, 90), ex(19, 2, 10, 12, 60), ex(23, 2, 10, 12, 60)],
      },
      {
        name: 'Full Body C',
        exercises: [ex(61, 3, 10, 12, 90), ex(5, 3, 8, 12, 90), ex(11, 3, 8, 12, 90), ex(15, 3, 12, 15, 60), ex(35, 3, 8, 12, 90), ex(39, 2, 12, 15, 60)],
      },
    ],
  },
  {
    id: 'torso-pierna-4',
    name: 'Torso / Pierna',
    description: 'Cuatro días: cada músculo se entrena dos veces por semana, una con foco en fuerza y otra en volumen.',
    level: 'intermediate',
    designedFor: 'commercial_gym',
    template: 'upper_lower_4',
    daysPerWeek: 4,
    days: [
      {
        name: 'Torso A',
        exercises: [ex(1, 4, 5, 8, 150), ex(10, 4, 6, 10, 120), ex(43, 3, 8, 10, 90), ex(7, 3, 8, 12, 90), ex(23, 3, 10, 12, 60), ex(20, 3, 8, 12, 60)],
      },
      {
        name: 'Pierna A',
        exercises: [ex(27, 4, 5, 8, 180), ex(32, 3, 8, 10, 120), ex(28, 3, 10, 12, 90), ex(33, 3, 10, 12, 75), ex(37, 4, 10, 15, 60), ex(39, 3, 10, 15, 60)],
      },
      {
        name: 'Torso B',
        exercises: [
          ex(2, 4, 8, 12, 90),
          ex(9, 4, 8, 12, 90),
          ex(14, 3, 10, 12, 75),
          ex(4, 3, 12, 15, 60),
          ex(15, 3, 12, 15, 60),
          ex(21, 3, 10, 12, 60, 1),
          ex(24, 3, 10, 12, 60, 1),
        ],
      },
      {
        name: 'Pierna B',
        exercises: [ex(29, 4, 8, 12, 120), ex(35, 4, 8, 12, 90), ex(30, 3, 12, 15, 60), ex(34, 3, 10, 15, 75), ex(38, 4, 12, 15, 60), ex(40, 3, 8, 12, 60)],
      },
    ],
  },
  {
    id: 'ppl-3',
    name: 'Push / Pull / Legs (3 días)',
    description: 'Empuje, tracción y pierna, una vez por semana cada uno. Buen equilibrio entre volumen y descanso.',
    level: 'intermediate',
    designedFor: 'commercial_gym',
    template: 'push_pull_legs_3',
    daysPerWeek: 3,
    days: [
      {
        name: 'Push',
        exercises: [ex(1, 4, 6, 10, 150), ex(2, 3, 8, 12, 90), ex(13, 3, 6, 10, 120), ex(15, 3, 12, 15, 60), ex(23, 3, 10, 12, 60), ex(25, 3, 10, 12, 60)],
      },
      {
        name: 'Pull',
        exercises: [ex(8, 3, 6, 10, 120), ex(10, 4, 6, 10, 120), ex(9, 3, 8, 12, 90), ex(17, 3, 12, 15, 60), ex(20, 3, 8, 12, 60), ex(21, 3, 10, 12, 60)],
      },
      {
        name: 'Legs',
        exercises: [ex(27, 4, 6, 10, 180), ex(32, 3, 8, 10, 120), ex(28, 3, 10, 12, 90), ex(33, 3, 10, 12, 75), ex(37, 4, 10, 15, 60), ex(40, 3, 8, 12, 60)],
      },
    ],
  },
  {
    id: 'ppl-6',
    name: 'Push / Pull / Legs (6 días)',
    description: 'Seis días: cada grupo dos veces por semana, el primer día más pesado y el segundo con más repeticiones.',
    level: 'intermediate',
    designedFor: 'commercial_gym',
    template: 'push_pull_legs_6',
    daysPerWeek: 6,
    days: [
      {
        name: 'Push A',
        exercises: [ex(1, 4, 6, 8, 150), ex(43, 3, 6, 10, 120), ex(2, 3, 8, 10, 90), ex(15, 4, 12, 15, 60), ex(23, 3, 8, 12, 60)],
      },
      {
        name: 'Pull A',
        exercises: [ex(8, 4, 6, 10, 120), ex(10, 4, 6, 8, 120), ex(11, 3, 8, 10, 90), ex(17, 3, 12, 15, 60), ex(20, 3, 8, 10, 60)],
      },
      {
        name: 'Legs A',
        exercises: [ex(27, 4, 6, 8, 180), ex(32, 3, 8, 10, 120), ex(28, 3, 10, 12, 90), ex(33, 3, 8, 12, 75), ex(37, 4, 8, 12, 60)],
      },
      {
        name: 'Push B',
        exercises: [ex(5, 4, 10, 12, 90), ex(3, 3, 8, 12, 90), ex(14, 3, 10, 12, 75), ex(4, 3, 12, 15, 60), ex(16, 3, 12, 15, 60), ex(25, 3, 10, 15, 60)],
      },
      {
        name: 'Pull B',
        exercises: [ex(7, 4, 10, 12, 90), ex(9, 4, 10, 12, 90), ex(45, 3, 8, 12, 90), ex(18, 3, 12, 15, 60), ex(21, 3, 10, 12, 60), ex(44, 3, 12, 15, 60)],
      },
      {
        name: 'Legs B',
        exercises: [ex(29, 4, 8, 12, 120), ex(35, 4, 8, 12, 90), ex(30, 3, 12, 15, 60), ex(34, 3, 10, 15, 75), ex(38, 4, 12, 15, 60), ex(39, 3, 12, 15, 60)],
      },
    ],
  },
  {
    id: 'fuerza-ab',
    name: 'Fuerza básica A/B',
    description:
      'Tres días por semana alternando dos sesiones con los grandes básicos y pocas repeticiones (A, B, A… y a la semana siguiente B, A, B).',
    level: 'intermediate',
    designedFor: 'commercial_gym',
    template: 'custom',
    daysPerWeek: 3,
    days: [
      { name: 'Fuerza A', exercises: [ex(27, 5, 5, 5, 180), ex(1, 5, 5, 5, 180), ex(10, 5, 5, 5, 150), ex(41, 3, 30, 50, 60)] },
      { name: 'Fuerza B', exercises: [ex(27, 3, 5, 5, 180), ex(13, 5, 5, 5, 180), ex(42, 1, 5, 5, 240), ex(8, 3, 5, 8, 150)] },
    ],
  },
  {
    id: 'hipertrofia-5',
    name: 'Hipertrofia 5 días',
    description: 'Cinco días con un grupo muscular principal por día y mucho volumen. Para quien ya tiene base.',
    level: 'intermediate',
    designedFor: 'commercial_gym',
    template: 'custom',
    daysPerWeek: 5,
    days: [
      { name: 'Pecho y tríceps', exercises: [ex(1, 4, 6, 10, 150), ex(2, 3, 8, 12, 90), ex(4, 3, 12, 15, 60), ex(23, 3, 10, 12, 60), ex(24, 3, 8, 12, 60)] },
      { name: 'Espalda y bíceps', exercises: [ex(8, 4, 6, 10, 120), ex(10, 3, 8, 10, 120), ex(9, 3, 10, 12, 90), ex(20, 3, 8, 12, 60), ex(21, 3, 10, 12, 60)] },
      { name: 'Piernas', exercises: [ex(27, 4, 6, 10, 180), ex(28, 3, 10, 12, 90), ex(32, 3, 8, 12, 120), ex(30, 3, 12, 15, 60), ex(33, 3, 10, 12, 75), ex(37, 4, 10, 15, 60)] },
      { name: 'Hombros y core', exercises: [ex(13, 4, 6, 10, 120), ex(15, 4, 12, 15, 60), ex(18, 3, 12, 15, 60), ex(17, 3, 12, 15, 60), ex(40, 3, 8, 12, 60), ex(39, 3, 12, 15, 60)] },
      { name: 'Brazos y glúteos', exercises: [ex(22, 3, 10, 12, 60), ex(25, 3, 10, 12, 60), ex(35, 4, 8, 12, 90), ex(34, 3, 10, 12, 75), ex(38, 4, 12, 15, 60)] },
    ],
  },
  {
    id: 'gluteo-pierna-4',
    name: 'Glúteo y pierna',
    description: 'Cuatro días con foco en glúteos y piernas, más un día de torso para mantener el resto.',
    level: 'intermediate',
    designedFor: 'commercial_gym',
    template: 'custom',
    daysPerWeek: 4,
    days: [
      { name: 'Glúteo y cuádriceps', exercises: [ex(27, 4, 8, 10, 150), ex(28, 3, 10, 12, 90), ex(31, 3, 8, 12, 90), ex(36, 3, 12, 15, 60), ex(37, 4, 12, 15, 60)] },
      { name: 'Glúteo e isquios', exercises: [ex(35, 4, 8, 12, 90), ex(32, 4, 8, 10, 120), ex(33, 3, 10, 12, 75), ex(68, 3, 12, 15, 60), ex(39, 3, 12, 15, 60)] },
      { name: 'Torso', exercises: [ex(7, 3, 8, 12, 90), ex(43, 3, 8, 12, 90), ex(9, 3, 10, 12, 90), ex(2, 3, 10, 12, 90), ex(19, 2, 10, 12, 60), ex(23, 2, 10, 12, 60)] },
      { name: 'Glúteo (volumen)', exercises: [ex(29, 3, 10, 12, 90), ex(61, 3, 10, 12, 90), ex(35, 3, 10, 15, 90), ex(34, 3, 10, 15, 75), ex(36, 4, 12, 20, 60), ex(68, 3, 12, 15, 60)] },
    ],
  },
  {
    id: 'casa-mancuernas',
    name: 'Casa con mancuernas',
    description: 'Tres días de cuerpo completo con mancuernas y tu peso corporal. Solo necesitás un par de mancuernas y un banco o silla.',
    level: 'beginner',
    designedFor: 'home_dumbbells',
    template: 'full_body_3',
    daysPerWeek: 3,
    days: [
      {
        name: 'Full Body A',
        exercises: [ex(60, 3, 10, 15, 90), ex(48, 3, 8, 12, 90), ex(11, 3, 8, 12, 90), ex(14, 3, 8, 12, 75), ex(41, 3, 30, 45, 60)],
      },
      {
        name: 'Full Body B',
        exercises: [ex(61, 3, 10, 12, 90), ex(47, 3, 8, 15, 90), ex(63, 3, 10, 12, 90), ex(15, 3, 12, 15, 60), ex(19, 3, 10, 12, 60), ex(69, 3, 12, 20, 45)],
      },
      {
        name: 'Full Body C',
        exercises: [ex(31, 3, 8, 12, 90), ex(49, 3, 10, 15, 60), ex(11, 3, 10, 12, 90), ex(53, 3, 8, 12, 75), ex(57, 3, 10, 12, 60), ex(65, 3, 10, 15, 90)],
      },
    ],
  },
  {
    id: 'casa-sin-equipamiento',
    name: 'Casa sin equipamiento',
    description: 'Tres días de cuerpo completo solo con tu peso corporal. Para el remo invertido necesitás una barra firme o una mesa resistente.',
    level: 'beginner',
    designedFor: 'bodyweight',
    template: 'full_body_3',
    daysPerWeek: 3,
    days: [
      {
        name: 'Full Body A',
        exercises: [ex(62, 3, 12, 20, 60), ex(47, 3, 6, 15, 90), ex(51, 3, 6, 12, 90), ex(64, 3, 12, 20, 60), ex(41, 3, 30, 50, 45)],
      },
      {
        name: 'Full Body B',
        exercises: [ex(62, 4, 15, 25, 60), ex(54, 3, 6, 12, 90), ex(55, 3, 8, 15, 75), ex(71, 3, 8, 12, 45), ex(74, 3, 10, 15, 45)],
      },
      {
        name: 'Full Body C',
        exercises: [ex(58, 3, 6, 12, 90), ex(51, 3, 6, 12, 90), ex(64, 3, 15, 25, 60), ex(70, 3, 20, 40, 45), ex(69, 3, 15, 25, 45)],
      },
    ],
  },
];

export function getPlanTemplate(planId: string): PlanTemplate | null {
  return PLAN_TEMPLATES.find((p) => p.id === planId) ?? null;
}
