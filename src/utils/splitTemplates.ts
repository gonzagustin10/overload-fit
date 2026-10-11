import type { SplitTemplate, SplitTemplateKey } from '../types/types';

/** Plantillas del Paso 1 del asistente. Generan los días del split automáticamente. */
export const SPLIT_TEMPLATES: Readonly<Record<SplitTemplateKey, SplitTemplate>> = {
  upper_lower_4: {
    key: 'upper_lower_4',
    name: 'Torso / Pierna',
    description: '4 días: cada grupo muscular 2 veces por semana.',
    daysPerWeek: 4,
    dayNames: ['Torso A', 'Pierna A', 'Torso B', 'Pierna B'],
  },
  push_pull_legs_3: {
    key: 'push_pull_legs_3',
    name: 'Push / Pull / Legs (3 días)',
    description: 'Empuje, tracción y pierna una vez por semana.',
    daysPerWeek: 3,
    dayNames: ['Push', 'Pull', 'Legs'],
  },
  push_pull_legs_6: {
    key: 'push_pull_legs_6',
    name: 'Push / Pull / Legs (6 días)',
    description: 'Empuje, tracción y pierna dos veces por semana.',
    daysPerWeek: 6,
    dayNames: ['Push A', 'Pull A', 'Legs A', 'Push B', 'Pull B', 'Legs B'],
  },
  full_body_3: {
    key: 'full_body_3',
    name: 'Full Body',
    description: '3 días de cuerpo completo.',
    daysPerWeek: 3,
    dayNames: ['Full Body A', 'Full Body B', 'Full Body C'],
  },
  custom: {
    key: 'custom',
    name: 'Split Personalizado',
    description: 'Definí vos la cantidad y el nombre de los días.',
    daysPerWeek: 0,
    dayNames: [],
  },
};

/** Para 'custom' se pasan los nombres elegidos por el usuario. */
export function generateDayNames(key: SplitTemplateKey, customDayNames: readonly string[] = []): string[] {
  if (key === 'custom') {
    const names = customDayNames.map((n) => n.trim()).filter((n) => n.length > 0);
    if (names.length === 0) throw new Error('Un split personalizado necesita al menos un día.');
    return names;
  }
  return [...SPLIT_TEMPLATES[key].dayNames];
}
