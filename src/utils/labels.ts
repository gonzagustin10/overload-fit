import type {
  Equipment,
  ExperienceLevel,
  GripType,
  GripWidth,
  Injury,
  MuscleGroup,
  SetType,
  Sex,
  TrainingLocation,
  WeightUnit,
} from '../types/types';

export const GRIP_TYPE_LABELS: Readonly<Record<GripType, string>> = {
  pronated: 'Prono',
  supinated: 'Supino',
  neutral: 'Neutro',
  mixed: 'Mixto',
};

export const GRIP_WIDTH_LABELS: Readonly<Record<GripWidth, string>> = {
  narrow: 'Cerrado',
  medium: 'Medio',
  wide: 'Ancho',
};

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

export const SET_TYPE_LABELS: Readonly<Record<SetType, { name: string; short: string; description: string }>> = {
  normal: {
    name: 'Serie normal',
    short: '',
    description: 'Serie de trabajo con un peso exigente, cerca del fallo. Es la que cuenta para tu progresión.',
  },
  warmup: {
    name: 'Calentamiento',
    short: 'C',
    description: 'Poco peso para preparar el músculo y practicar la técnica. No cuenta para la progresión ni los récords.',
  },
  drop: {
    name: 'Descendente',
    short: 'D',
    description:
      'Justo después de una serie, bajás el peso y seguís hasta el fallo. Suma volumen y récords, pero no cambia la sugerencia de peso.',
  },
  failure: {
    name: 'Al fallo',
    short: 'F',
    description: 'Llegás al punto en que no podés completar otra repetición con buena técnica. Cuenta como una serie normal.',
  },
};

export const TRAINING_LOCATION_LABELS: Readonly<Record<TrainingLocation, { title: string; description: string }>> = {
  commercial_gym: { title: 'Gimnasio completo', description: 'Barras, mancuernas, máquinas y poleas.' },
  small_gym: { title: 'Gimnasio chico', description: 'Barras, mancuernas y poleas; pocas máquinas.' },
  home_dumbbells: { title: 'Casa con mancuernas', description: 'Mancuernas, kettlebells o bandas.' },
  bodyweight: { title: 'Sin equipamiento', description: 'Peso corporal y bandas.' },
};

export const INJURY_LABELS: Readonly<Record<Injury, string>> = {
  back: 'Espalda baja',
  knee: 'Rodilla',
  hip: 'Cadera',
  shoulder: 'Hombro',
  elbow: 'Codo',
  wrist: 'Muñeca',
};
