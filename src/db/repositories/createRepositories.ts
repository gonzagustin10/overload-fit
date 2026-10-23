import type { SQLiteDatabase } from 'expo-sqlite';

import { BodyWeightRepository } from './BodyWeightRepository';
import { ExerciseNoteRepository } from './ExerciseNoteRepository';
import { ExerciseRepository } from './ExerciseRepository';
import { ProfileRepository } from './ProfileRepository';
import { RoutineRepository } from './RoutineRepository';
import { WorkoutRepository } from './WorkoutRepository';

export interface Repositories {
  exercises: ExerciseRepository;
  routines: RoutineRepository;
  workouts: WorkoutRepository;
  profiles: ProfileRepository;
  bodyWeights: BodyWeightRepository;
  exerciseNotes: ExerciseNoteRepository;
}

/**
 * Todos los repositorios sobre una conexión. Está aparte de `index.ts` para que los tests
 * puedan usarlo aunque mockeen `getRepositories`.
 */
export function createRepositories(db: SQLiteDatabase): Repositories {
  return {
    exercises: new ExerciseRepository(db),
    routines: new RoutineRepository(db),
    workouts: new WorkoutRepository(db),
    profiles: new ProfileRepository(db),
    bodyWeights: new BodyWeightRepository(db),
    exerciseNotes: new ExerciseNoteRepository(db),
  };
}
