import * as SQLite from 'expo-sqlite';

import { createLogger } from '../utils/logger';
import { MIGRATIONS } from './schema';
import { SEED_EXERCISES } from './seedExercises';

const DB_NAME = 'overload-fit.db';
const log = createLogger('db');

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

/** Devuelve la instancia única de la DB, ya migrada y con el catálogo base cargado. */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  dbPromise ??= initDatabase().catch((error: unknown) => {
    // Si falla, no se cachea el error: "Reintentar" vuelve a intentar abrirla.
    dbPromise = null;
    log.error('No se pudo abrir la base de datos:', error);
    throw error;
  });
  return dbPromise;
}

async function initDatabase(): Promise<SQLite.SQLiteDatabase> {
  const startedAt = Date.now();
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await runMigrations(db);
  await seedExercises(db);
  log.info(`Base lista (${DB_NAME}, esquema v${MIGRATIONS.length}) en ${Date.now() - startedAt} ms`);
  return db;
}

async function runMigrations(db: SQLite.SQLiteDatabase): Promise<void> {
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;
  if (currentVersion < MIGRATIONS.length) {
    log.info(`Migrando esquema v${currentVersion} → v${MIGRATIONS.length}`);
  }

  for (let version = currentVersion; version < MIGRATIONS.length; version++) {
    const migration = MIGRATIONS[version];
    if (migration === undefined) break;
    await db.withTransactionAsync(async () => {
      await db.execAsync(migration);
      // PRAGMA no admite parámetros; `version` es un entero controlado por nosotros.
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}

/**
 * Inserta el catálogo base. Idempotente (INSERT OR IGNORE): al agregar ejercicios nuevos
 * a SEED_EXERCISES se insertan en el próximo arranque sin duplicar los existentes.
 * Se marcan 'synced' porque ya existen en Supabase con los mismos IDs.
 */
async function seedExercises(db: SQLite.SQLiteDatabase): Promise<void> {
  await db.withTransactionAsync(async () => {
    const statement = await db.prepareAsync(
      `INSERT OR IGNORE INTO exercises
         (id, user_id, name, muscle_group, secondary_muscle_groups, equipment, is_custom, sync_status)
       VALUES ($id, NULL, $name, $muscleGroup, $secondary, $equipment, 0, 'synced')`,
    );
    try {
      for (const e of SEED_EXERCISES) {
        await statement.executeAsync({
          $id: e.id,
          $name: e.name,
          $muscleGroup: e.muscleGroup,
          $secondary: JSON.stringify(e.secondaryMuscleGroups),
          $equipment: e.equipment,
        });
      }
    } finally {
      await statement.finalizeAsync();
    }
  });
}
