import type { Equipment, MuscleGroup } from '../types/types';

export interface SeedExercise {
  id: string;
  name: string;
  muscleGroup: MuscleGroup;
  secondaryMuscleGroups: MuscleGroup[];
  equipment: Equipment;
}

/**
 * Catálogo base. Los IDs son FIJOS y deben coincidir con `supabase/seed.sql`:
 * así el mismo ejercicio tiene el mismo ID en todos los dispositivos y en la nube.
 * Para agregar ejercicios: usar el siguiente ID libre, nunca reutilizar ni cambiar uno existente.
 */
const id = (n: number): string => `00000000-0000-4000-8000-${n.toString(16).padStart(12, '0')}`;

export const SEED_EXERCISES: readonly SeedExercise[] = [
  // Pecho
  { id: id(1), name: 'Press de banca con barra', muscleGroup: 'chest', secondaryMuscleGroups: ['triceps', 'shoulders'], equipment: 'barbell' },
  { id: id(2), name: 'Press inclinado con mancuernas', muscleGroup: 'chest', secondaryMuscleGroups: ['shoulders', 'triceps'], equipment: 'dumbbell' },
  { id: id(3), name: 'Press inclinado con barra', muscleGroup: 'chest', secondaryMuscleGroups: ['shoulders', 'triceps'], equipment: 'barbell' },
  { id: id(4), name: 'Aperturas en polea', muscleGroup: 'chest', secondaryMuscleGroups: [], equipment: 'cable' },
  { id: id(5), name: 'Press en máquina convergente', muscleGroup: 'chest', secondaryMuscleGroups: ['triceps'], equipment: 'machine' },
  { id: id(6), name: 'Fondos en paralelas', muscleGroup: 'chest', secondaryMuscleGroups: ['triceps', 'shoulders'], equipment: 'bodyweight' },

  // Espalda
  { id: id(7), name: 'Jalón al pecho', muscleGroup: 'back', secondaryMuscleGroups: ['biceps'], equipment: 'cable' },
  { id: id(8), name: 'Dominadas', muscleGroup: 'back', secondaryMuscleGroups: ['biceps'], equipment: 'bodyweight' },
  { id: id(9), name: 'Remo Gironda', muscleGroup: 'back', secondaryMuscleGroups: ['biceps'], equipment: 'cable' },
  { id: id(10), name: 'Remo con barra', muscleGroup: 'back', secondaryMuscleGroups: ['biceps', 'hamstrings'], equipment: 'barbell' },
  { id: id(11), name: 'Remo con mancuerna a una mano', muscleGroup: 'back', secondaryMuscleGroups: ['biceps'], equipment: 'dumbbell' },
  { id: id(45), name: 'Remo en T', muscleGroup: 'back', secondaryMuscleGroups: ['biceps'], equipment: 'barbell' },
  { id: id(12), name: 'Pullover en polea', muscleGroup: 'back', secondaryMuscleGroups: [], equipment: 'cable' },

  // Hombros
  { id: id(13), name: 'Press militar con barra', muscleGroup: 'shoulders', secondaryMuscleGroups: ['triceps'], equipment: 'barbell' },
  { id: id(14), name: 'Press de hombros con mancuernas', muscleGroup: 'shoulders', secondaryMuscleGroups: ['triceps'], equipment: 'dumbbell' },
  { id: id(43), name: 'Press militar con mancuernas', muscleGroup: 'shoulders', secondaryMuscleGroups: ['triceps'], equipment: 'dumbbell' },
  { id: id(15), name: 'Vuelos laterales', muscleGroup: 'shoulders', secondaryMuscleGroups: [], equipment: 'dumbbell' },
  { id: id(16), name: 'Vuelos laterales en polea', muscleGroup: 'shoulders', secondaryMuscleGroups: [], equipment: 'cable' },
  { id: id(17), name: 'Face pull', muscleGroup: 'shoulders', secondaryMuscleGroups: ['back'], equipment: 'cable' },
  { id: id(18), name: 'Pájaros (deltoides posterior)', muscleGroup: 'shoulders', secondaryMuscleGroups: ['back'], equipment: 'dumbbell' },
  { id: id(46), name: 'Posterior en máquina (peck deck)', muscleGroup: 'shoulders', secondaryMuscleGroups: ['back'], equipment: 'machine' },

  // Bíceps
  { id: id(19), name: 'Curl de bíceps con mancuernas', muscleGroup: 'biceps', secondaryMuscleGroups: ['forearms'], equipment: 'dumbbell' },
  { id: id(20), name: 'Curl con barra', muscleGroup: 'biceps', secondaryMuscleGroups: ['forearms'], equipment: 'barbell' },
  { id: id(21), name: 'Curl martillo', muscleGroup: 'biceps', secondaryMuscleGroups: ['forearms'], equipment: 'dumbbell' },
  { id: id(22), name: 'Curl predicador', muscleGroup: 'biceps', secondaryMuscleGroups: [], equipment: 'machine' },
  { id: id(44), name: 'Curl de bíceps en polea', muscleGroup: 'biceps', secondaryMuscleGroups: ['forearms'], equipment: 'cable' },

  // Tríceps
  { id: id(23), name: 'Extensión de tríceps en polea', muscleGroup: 'triceps', secondaryMuscleGroups: [], equipment: 'cable' },
  { id: id(24), name: 'Press francés', muscleGroup: 'triceps', secondaryMuscleGroups: [], equipment: 'barbell' },
  { id: id(25), name: 'Extensión de tríceps sobre la cabeza', muscleGroup: 'triceps', secondaryMuscleGroups: [], equipment: 'cable' },
  { id: id(26), name: 'Press de banca agarre cerrado', muscleGroup: 'triceps', secondaryMuscleGroups: ['chest'], equipment: 'barbell' },

  // Cuádriceps
  { id: id(27), name: 'Sentadilla con barra', muscleGroup: 'quads', secondaryMuscleGroups: ['glutes', 'core'], equipment: 'barbell' },
  { id: id(28), name: 'Prensa de piernas', muscleGroup: 'quads', secondaryMuscleGroups: ['glutes'], equipment: 'machine' },
  { id: id(29), name: 'Sentadilla hack', muscleGroup: 'quads', secondaryMuscleGroups: ['glutes'], equipment: 'machine' },
  { id: id(30), name: 'Extensión de cuádriceps', muscleGroup: 'quads', secondaryMuscleGroups: [], equipment: 'machine' },
  { id: id(31), name: 'Sentadilla búlgara', muscleGroup: 'quads', secondaryMuscleGroups: ['glutes'], equipment: 'dumbbell' },

  // Isquiotibiales
  { id: id(32), name: 'Peso muerto rumano', muscleGroup: 'hamstrings', secondaryMuscleGroups: ['glutes', 'back'], equipment: 'barbell' },
  { id: id(33), name: 'Curl femoral acostado', muscleGroup: 'hamstrings', secondaryMuscleGroups: [], equipment: 'machine' },
  { id: id(34), name: 'Curl femoral sentado', muscleGroup: 'hamstrings', secondaryMuscleGroups: [], equipment: 'machine' },

  // Glúteos
  { id: id(35), name: 'Hip thrust', muscleGroup: 'glutes', secondaryMuscleGroups: ['hamstrings'], equipment: 'barbell' },
  { id: id(36), name: 'Abducción de cadera en máquina', muscleGroup: 'glutes', secondaryMuscleGroups: [], equipment: 'machine' },

  // Gemelos
  { id: id(37), name: 'Elevación de talones de pie', muscleGroup: 'calves', secondaryMuscleGroups: [], equipment: 'machine' },
  { id: id(38), name: 'Elevación de talones sentado', muscleGroup: 'calves', secondaryMuscleGroups: [], equipment: 'machine' },

  // Core
  { id: id(39), name: 'Crunch en polea', muscleGroup: 'core', secondaryMuscleGroups: [], equipment: 'cable' },
  { id: id(40), name: 'Elevación de piernas colgado', muscleGroup: 'core', secondaryMuscleGroups: [], equipment: 'bodyweight' },
  { id: id(41), name: 'Plancha', muscleGroup: 'core', secondaryMuscleGroups: [], equipment: 'bodyweight' },

  // Cuerpo completo
  { id: id(42), name: 'Peso muerto convencional', muscleGroup: 'full_body', secondaryMuscleGroups: ['back', 'hamstrings', 'glutes'], equipment: 'barbell' },

  // Ampliación del catálogo: mancuernas, peso corporal y algunas máquinas (para planes en casa y gimnasios chicos).
  { id: id(47), name: 'Flexiones', muscleGroup: 'chest', secondaryMuscleGroups: ['triceps', 'shoulders'], equipment: 'bodyweight' },
  { id: id(48), name: 'Press de banca con mancuernas', muscleGroup: 'chest', secondaryMuscleGroups: ['triceps', 'shoulders'], equipment: 'dumbbell' },
  { id: id(49), name: 'Aperturas con mancuernas', muscleGroup: 'chest', secondaryMuscleGroups: [], equipment: 'dumbbell' },
  { id: id(50), name: 'Aperturas en máquina (pec deck)', muscleGroup: 'chest', secondaryMuscleGroups: [], equipment: 'machine' },
  { id: id(51), name: 'Remo invertido', muscleGroup: 'back', secondaryMuscleGroups: ['biceps'], equipment: 'bodyweight' },
  { id: id(52), name: 'Remo en máquina', muscleGroup: 'back', secondaryMuscleGroups: ['biceps'], equipment: 'machine' },
  { id: id(53), name: 'Press Arnold', muscleGroup: 'shoulders', secondaryMuscleGroups: ['triceps'], equipment: 'dumbbell' },
  { id: id(54), name: 'Flexiones en pica', muscleGroup: 'shoulders', secondaryMuscleGroups: ['triceps'], equipment: 'bodyweight' },
  { id: id(73), name: 'Press de hombros en máquina', muscleGroup: 'shoulders', secondaryMuscleGroups: ['triceps'], equipment: 'machine' },
  { id: id(55), name: 'Fondos en banco', muscleGroup: 'triceps', secondaryMuscleGroups: ['chest', 'shoulders'], equipment: 'bodyweight' },
  { id: id(56), name: 'Patada de tríceps con mancuerna', muscleGroup: 'triceps', secondaryMuscleGroups: [], equipment: 'dumbbell' },
  { id: id(57), name: 'Extensión de tríceps sobre la cabeza con mancuerna', muscleGroup: 'triceps', secondaryMuscleGroups: [], equipment: 'dumbbell' },
  { id: id(58), name: 'Flexiones diamante', muscleGroup: 'triceps', secondaryMuscleGroups: ['chest', 'shoulders'], equipment: 'bodyweight' },
  { id: id(59), name: 'Curl inclinado con mancuernas', muscleGroup: 'biceps', secondaryMuscleGroups: ['forearms'], equipment: 'dumbbell' },
  { id: id(60), name: 'Sentadilla goblet', muscleGroup: 'quads', secondaryMuscleGroups: ['glutes', 'core'], equipment: 'dumbbell' },
  { id: id(61), name: 'Zancadas con mancuernas', muscleGroup: 'quads', secondaryMuscleGroups: ['glutes', 'hamstrings'], equipment: 'dumbbell' },
  { id: id(62), name: 'Sentadilla con peso corporal', muscleGroup: 'quads', secondaryMuscleGroups: ['glutes'], equipment: 'bodyweight' },
  { id: id(66), name: 'Subida al banco (step-up)', muscleGroup: 'quads', secondaryMuscleGroups: ['glutes'], equipment: 'dumbbell' },
  { id: id(63), name: 'Peso muerto rumano con mancuernas', muscleGroup: 'hamstrings', secondaryMuscleGroups: ['glutes', 'back'], equipment: 'dumbbell' },
  { id: id(64), name: 'Puente de glúteos', muscleGroup: 'glutes', secondaryMuscleGroups: ['hamstrings'], equipment: 'bodyweight' },
  { id: id(65), name: 'Hip thrust con mancuerna', muscleGroup: 'glutes', secondaryMuscleGroups: ['hamstrings'], equipment: 'dumbbell' },
  { id: id(68), name: 'Patada de glúteo en polea', muscleGroup: 'glutes', secondaryMuscleGroups: ['hamstrings'], equipment: 'cable' },
  { id: id(67), name: 'Elevación de talones con mancuernas', muscleGroup: 'calves', secondaryMuscleGroups: [], equipment: 'dumbbell' },
  { id: id(69), name: 'Abdominales (crunch)', muscleGroup: 'core', secondaryMuscleGroups: [], equipment: 'bodyweight' },
  { id: id(70), name: 'Plancha lateral', muscleGroup: 'core', secondaryMuscleGroups: [], equipment: 'bodyweight' },
  { id: id(71), name: 'Bicho muerto (dead bug)', muscleGroup: 'core', secondaryMuscleGroups: [], equipment: 'bodyweight' },
  { id: id(74), name: 'Elevación de piernas acostado', muscleGroup: 'core', secondaryMuscleGroups: [], equipment: 'bodyweight' },
  { id: id(72), name: 'Swing con kettlebell', muscleGroup: 'full_body', secondaryMuscleGroups: ['glutes', 'hamstrings', 'back'], equipment: 'kettlebell' },
];
