import type { Equipment, ExperienceLevel, MuscleGroup, Sex, WeightUnit } from '../types/types';

export const MUSCLE_GROUP_LABELS: Readonly<Record<MuscleGroup, string>> = {
  chest: 'Pecho',
  back: 'Espalda',
  shoulders: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebrazos',
  quads: 'Cuádriceps',
  hamstrings: 'Isquiotibiales',
  glutes: 'Glúteos',
  calves: 'Gemelos',
  core: 'Core',
  full_body: 'Cuerpo completo',
};

export const EQUIPMENT_LABELS: Readonly<Record<Equipment, string>> = {
  barbell: 'Barra',
  dumbbell: 'Mancuernas',
  machine: 'Máquina',
  cable: 'Polea',
  bodyweight: 'Peso corporal',
  kettlebell: 'Kettlebell',
  band: 'Banda',
  other: 'Otro',
};

export const SEX_LABELS: Readonly<Record<Sex, string>> = {
  male: 'Hombre',
  female: 'Mujer',
};

export const EXPERIENCE_LABELS: Readonly<Record<ExperienceLevel, { title: string; description: string }>> = {
  never: { title: 'Nunca entrené', description: 'Es mi primera vez en un gimnasio.' },
  beginner: { title: 'Principiante', description: 'Entreno hace menos de un año.' },
  intermediate: { title: 'Intermedio', description: 'Entreno de forma constante hace 1 a 3 años.' },
  advanced: { title: 'Avanzado', description: 'Entreno hace más de 3 años y conozco mis marcas.' },
};

export const WEIGHT_UNIT_LABELS: Readonly<Record<WeightUnit, string>> = {
  kg: 'Kilos (kg)',
  lb: 'Libras (lb)',
};
