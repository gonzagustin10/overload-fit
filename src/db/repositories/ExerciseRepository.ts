import type { SQLiteDatabase } from 'expo-sqlite';

import {
  MUSCLE_GROUPS,
  type Exercise,
  type MuscleGroup,
  type NewCustomExercise,
  type UUID,
} from '../../types/types';
import { nowISO } from '../../utils/dates';
import { generateId } from '../../utils/uuid';
import { mapExercise, type ExerciseRow } from '../mappers';

const MAX_NAME_LENGTH = 120;

/**
 * Visibilidad: catálogo base (user_id NULL) + ejercicios custom del usuario actual.
 * `userId` null (sin sesión) → solo el catálogo base.
 */
const VISIBLE_TO_USER = '(user_id IS NULL OR user_id = $userId)';

export class ExerciseRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  /** Todos los ejercicios activos, ordenados por grupo muscular y nombre. */
  async getAll(userId: UUID | null): Promise<Exercise[]> {
    const rows = await this.db.getAllAsync<ExerciseRow>(
      `SELECT * FROM exercises
       WHERE deleted_at IS NULL AND ${VISIBLE_TO_USER}
       ORDER BY muscle_group, name COLLATE NOCASE`,
      { $userId: userId },
    );
    return rows.map(mapExercise);
  }

  /**
   * Ejercicios activos de un grupo muscular.
   * Con `includeSecondary` también trae los que lo trabajan como grupo secundario
   * (ej. "Fondos en paralelas" al filtrar por tríceps).
   */
  async getByMuscleGroup(
    muscleGroup: MuscleGroup,
    userId: UUID | null,
    { includeSecondary = false }: { includeSecondary?: boolean } = {},
  ): Promise<Exercise[]> {
    const secondaryClause = includeSecondary
      ? `OR EXISTS (SELECT 1 FROM json_each(secondary_muscle_groups) WHERE value = $muscleGroup)`
      : '';

    const rows = await this.db.getAllAsync<ExerciseRow>(
      `SELECT * FROM exercises
       WHERE deleted_at IS NULL
         AND ${VISIBLE_TO_USER}
         AND (muscle_group = $muscleGroup ${secondaryClause})
       ORDER BY (muscle_group = $muscleGroup) DESC, name COLLATE NOCASE`,
      { $userId: userId, $muscleGroup: muscleGroup },
    );
    return rows.map(mapExercise);
  }

  async getById(id: UUID): Promise<Exercise | null> {
    const row = await this.db.getFirstAsync<ExerciseRow>('SELECT * FROM exercises WHERE id = $id', {
      $id: id,
    });
    return row ? mapExercise(row) : null;
  }

  /** Crea un ejercicio custom con UUID local y lo deja pendiente de sincronizar. */
  async createCustom(input: NewCustomExercise, userId: UUID): Promise<Exercise> {
    const name = input.name.trim();
    if (name.length === 0 || name.length > MAX_NAME_LENGTH) {
      throw new Error(`El nombre debe tener entre 1 y ${MAX_NAME_LENGTH} caracteres.`);
    }
    if (!MUSCLE_GROUPS.includes(input.muscleGroup)) {
      throw new Error(`Grupo muscular inválido: ${input.muscleGroup}`);
    }

    const duplicate = await this.db.getFirstAsync<{ id: string }>(
      `SELECT id FROM exercises
       WHERE deleted_at IS NULL AND ${VISIBLE_TO_USER} AND name = $name COLLATE NOCASE`,
      { $userId: userId, $name: name },
    );
    if (duplicate) {
      throw new Error(`Ya existe un ejercicio llamado "${name}".`);
    }

    const now = nowISO();
    const exercise: Exercise = {
      id: generateId(),
      userId,
      name,
      muscleGroup: input.muscleGroup,
      // Sin duplicados y sin repetir el grupo principal.
      secondaryMuscleGroups: [...new Set(input.secondaryMuscleGroups ?? [])].filter(
        (group) => group !== input.muscleGroup,
      ),
      equipment: input.equipment,
      isCustom: true,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await this.db.runAsync(
      `INSERT INTO exercises
         (id, user_id, name, muscle_group, secondary_muscle_groups, equipment, is_custom,
          created_at, updated_at, deleted_at, sync_status)
       VALUES
         ($id, $userId, $name, $muscleGroup, $secondary, $equipment, 1,
          $now, $now, NULL, 'pending')`,
      {
        $id: exercise.id,
        $userId: userId,
        $name: exercise.name,
        $muscleGroup: exercise.muscleGroup,
        $secondary: JSON.stringify(exercise.secondaryMuscleGroups),
        $equipment: exercise.equipment,
        $now: now,
      },
    );

    return exercise;
  }
}
