import { getDatabase } from '../database';
import { ExerciseRepository } from './ExerciseRepository';
import { RoutineRepository } from './RoutineRepository';
import { WorkoutRepository } from './WorkoutRepository';

export { ExerciseRepository, RoutineRepository, WorkoutRepository };

export interface Repositories {
  exercises: ExerciseRepository;
  routines: RoutineRepository;
  workouts: WorkoutRepository;
}

let repositoriesPromise: Promise<Repositories> | null = null;

/** Repositorios sobre la instancia única de la DB (ya migrada y con seed). */
export function getRepositories(): Promise<Repositories> {
  repositoriesPromise ??= getDatabase().then((db) => ({
    exercises: new ExerciseRepository(db),
    routines: new RoutineRepository(db),
    workouts: new WorkoutRepository(db),
  }));
  return repositoriesPromise;
}
