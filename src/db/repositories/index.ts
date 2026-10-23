import { getDatabase } from '../database';
import { BodyWeightRepository } from './BodyWeightRepository';
import { createRepositories, type Repositories } from './createRepositories';
import { ExerciseRepository } from './ExerciseRepository';
import { ProfileRepository } from './ProfileRepository';
import { RoutineRepository } from './RoutineRepository';
import { WorkoutRepository } from './WorkoutRepository';

export { BodyWeightRepository, ExerciseRepository, ProfileRepository, RoutineRepository, WorkoutRepository };
export { createRepositories, type Repositories };

let repositoriesPromise: Promise<Repositories> | null = null;

/** Repositorios sobre la instancia única de la DB (ya migrada y con seed). */
export function getRepositories(): Promise<Repositories> {
  repositoriesPromise ??= getDatabase().then(createRepositories);
  return repositoriesPromise;
}
