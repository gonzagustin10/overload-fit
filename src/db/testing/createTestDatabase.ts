/// <reference types="node" />
import type { SQLiteDatabase } from 'expo-sqlite';
import { DatabaseSync } from 'node:sqlite';

import { MIGRATIONS } from '../schema';
import { SEED_EXERCISES } from '../seedExercises';

type Params = Record<string, string | number | null>;

/**
 * Solo para tests (Jest corre en Node, sin módulos nativos de Expo).
 * Implementa el subconjunto de la API de expo-sqlite que usan los repositorios,
 * sobre `node:sqlite` en memoria: mismo motor SQLite, mismo SQL.
 */
export function createTestDatabase(): SQLiteDatabase {
  const native = new DatabaseSync(':memory:');
  native.exec('PRAGMA foreign_keys = ON;');
  for (const migration of MIGRATIONS) native.exec(migration);

  const insertSeed = native.prepare(
    `INSERT INTO exercises (id, user_id, name, muscle_group, secondary_muscle_groups, equipment, is_custom, sync_status)
     VALUES ($id, NULL, $name, $muscleGroup, $secondary, $equipment, 0, 'synced')`,
  );
  for (const e of SEED_EXERCISES) {
    insertSeed.run({
      id: e.id,
      name: e.name,
      muscleGroup: e.muscleGroup,
      secondary: JSON.stringify(e.secondaryMuscleGroups),
      equipment: e.equipment,
    });
  }

  // expo-sqlite ignora parámetros nombrados que no aparecen en la query; node:sqlite no.
  const bind = (sql: string, params: Params = {}): Record<string, string | number | null> =>
    Object.fromEntries(
      Object.entries(params)
        .filter(([key]) => new RegExp(`\\${key}\\b`).test(sql))
        .map(([key, value]) => [key.replace(/^\$/, ''), value]),
    );

  const db = {
    getAllAsync: async (sql: string, params?: Params) =>
      native.prepare(sql).all(bind(sql, params)).map((row) => ({ ...row })),
    getFirstAsync: async (sql: string, params?: Params) => {
      const row = native.prepare(sql).get(bind(sql, params));
      return row ? { ...row } : null;
    },
    runAsync: async (sql: string, params?: Params) => {
      const result = native.prepare(sql).run(bind(sql, params));
      return { changes: Number(result.changes), lastInsertRowId: Number(result.lastInsertRowid) };
    },
    withExclusiveTransactionAsync: async (task: (txn: unknown) => Promise<void>) => {
      native.exec('BEGIN');
      try {
        await task(db);
        native.exec('COMMIT');
      } catch (error) {
        native.exec('ROLLBACK');
        throw error;
      }
    },
  };

  return db as unknown as SQLiteDatabase;
}
