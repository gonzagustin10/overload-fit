import type { SQLiteDatabase } from 'expo-sqlite';

import type { UUID } from '../../types/types';
import { nowISO } from '../../utils/dates';
import { getDatabase } from '../database';
import type { SyncedTable } from '../schema';
import { runInTransaction } from '../transaction';
import { TABLE_SPECS, type LocalRow, type TableSpec } from './tableSpecs';

export interface PushedRowVersion {
  id: string;
  updatedAt: string;
}

const specOf = (table: SyncedTable): TableSpec => {
  const spec = TABLE_SPECS.find((s) => s.table === table);
  if (!spec) throw new Error(`Tabla no sincronizable: ${table}`);
  return spec;
};

/** Acceso a SQLite para el motor de sincronización y la migración de usuario local → real. */
export class LocalSyncDao {
  constructor(private readonly db: SQLiteDatabase) {}

  /** Filas pendientes de subir del usuario cuyo padre ya está subido, las más viejas primero. */
  getPendingRows(table: SyncedTable, userId: UUID, limit: number): Promise<LocalRow[]> {
    const spec = specOf(table);
    return this.db.getAllAsync<LocalRow>(
      `SELECT ${spec.columns.map((c) => `t.${c}`).join(', ')}
       FROM ${table} t
       WHERE t.sync_status = 'pending' AND ${spec.ownedBy}${spec.parentPushed ? ` AND ${spec.parentPushed}` : ''}
       ORDER BY t.updated_at
       LIMIT $limit`,
      { $userId: userId, $limit: limit },
    );
  }

  /**
   * Marca como sincronizadas las filas subidas, pero solo si no cambiaron mientras
   * se subían (mismo updated_at). Si cambiaron, siguen 'pending' y se suben de nuevo.
   */
  async markSynced(table: SyncedTable, versions: readonly PushedRowVersion[]): Promise<void> {
    if (versions.length === 0) return;
    specOf(table);
    await this.db.runAsync(
      `UPDATE ${table} SET sync_status = 'synced'
       WHERE sync_status = 'pending'
         AND EXISTS (
           SELECT 1 FROM json_each($versions) v
           WHERE json_extract(v.value, '$.id') = ${table}.id
             AND json_extract(v.value, '$.updatedAt') = ${table}.updated_at
         )`,
      { $versions: JSON.stringify(versions) },
    );
  }

  /**
   * Inserta o actualiza filas que vienen de Supabase, como 'synced'.
   * Una fila local con cambios pendientes NO se pisa: se sube en el próximo push
   * y gana (last-write-wins desde el cliente).
   * @returns cantidad de filas aplicadas.
   */
  async applyRemoteRows(table: SyncedTable, rows: readonly LocalRow[]): Promise<number> {
    if (rows.length === 0) return 0;
    const spec = specOf(table);
    const columns = spec.columns;
    const updates = columns.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`);
    const sql = `INSERT INTO ${table} (${columns.join(', ')}, sync_status)
      VALUES (${columns.map((c) => `$${c}`).join(', ')}, 'synced')
      ON CONFLICT (id) DO UPDATE SET ${updates.join(', ')}, sync_status = 'synced'
      WHERE ${table}.sync_status != 'pending'`;

    let applied = 0;
    await runInTransaction(this.db, async (txn) => {
      for (const row of rows) {
        const params = Object.fromEntries(columns.map((c) => [`$${c}`, row[c] ?? null]));
        const result = await txn.runAsync(sql, params);
        applied += result.changes;
      }
    });
    return applied;
  }

  async getCursor(key: string): Promise<string | null> {
    const row = await this.db.getFirstAsync<{ last_pulled_at: string | null }>(
      'SELECT last_pulled_at FROM sync_state WHERE table_name = $key',
      { $key: key },
    );
    return row?.last_pulled_at ?? null;
  }

  async setCursor(key: string, value: string): Promise<void> {
    await this.db.runAsync(
      `INSERT INTO sync_state (table_name, last_pulled_at) VALUES ($key, $value)
       ON CONFLICT (table_name) DO UPDATE SET last_pulled_at = excluded.last_pulled_at`,
      { $key: key, $value: value },
    );
  }

  /**
   * Reasigna los datos del perfil local (UUID temporal) a la cuenta real recién iniciada
   * y los deja pendientes de subir. Los hijos se marcan antes de cambiar a los padres.
   *
   * @param deactivateSplits true si la cuenta ya tiene una rutina activa en la nube:
   *   evita violar la regla de "una sola rutina activa por usuario" en Supabase.
   * @param keepRemoteProfile true si la cuenta ya tiene perfil en la nube: el perfil local se
   *   descarta y el de la cuenta llega en el próximo pull (es el que el usuario ya configuró).
   */
  async reassignOwner(
    fromUserId: UUID,
    toUserId: UUID,
    { deactivateSplits, keepRemoteProfile = false }: { deactivateSplits: boolean; keepRemoteProfile?: boolean },
  ): Promise<void> {
    if (fromUserId === toUserId) return;
    const params = { $from: fromUserId, $to: toUserId, $now: nowISO() };
    const touch = `updated_at = $now, sync_status = 'pending'`;

    await runInTransaction(this.db, async (txn) => {
      await txn.runAsync(
        `UPDATE routine_exercises SET ${touch}
         WHERE split_day_id IN (
           SELECT d.id FROM split_days d JOIN split_configs s ON s.id = d.split_id WHERE s.user_id = $from
         )`,
        params,
      );
      await txn.runAsync(
        `UPDATE split_days SET ${touch}
         WHERE split_id IN (SELECT id FROM split_configs WHERE user_id = $from)`,
        params,
      );
      await txn.runAsync(
        `UPDATE set_logs SET ${touch}
         WHERE workout_log_id IN (SELECT id FROM workout_logs WHERE user_id = $from)`,
        params,
      );
      await txn.runAsync(
        `UPDATE split_configs SET user_id = $to, ${touch}${deactivateSplits ? ', is_active = 0' : ''}
         WHERE user_id = $from`,
        params,
      );
      await txn.runAsync(`UPDATE workout_logs SET user_id = $to, ${touch} WHERE user_id = $from`, params);
      await txn.runAsync(`UPDATE exercises SET user_id = $to, ${touch} WHERE user_id = $from`, params);
      await txn.runAsync(`UPDATE body_weight_logs SET user_id = $to, ${touch} WHERE user_id = $from`, params);
      await txn.runAsync(`UPDATE exercise_notes SET user_id = $to, ${touch} WHERE user_id = $from`, params);
      // El perfil usa id = user_id. Si la cuenta ya tiene uno (en la nube o ya bajado), gana ese.
      await txn.runAsync(
        `DELETE FROM user_profiles
         WHERE id = $from AND ($keepRemote = 1 OR EXISTS (SELECT 1 FROM user_profiles WHERE id = $to))`,
        { ...params, $keepRemote: keepRemoteProfile ? 1 : 0 },
      );
      await txn.runAsync(`UPDATE user_profiles SET id = $to, user_id = $to, ${touch} WHERE id = $from`, params);
    });
  }
}

let daoPromise: Promise<LocalSyncDao> | null = null;

export function getLocalSyncDao(): Promise<LocalSyncDao> {
  daoPromise ??= getDatabase().then((db) => new LocalSyncDao(db));
  return daoPromise;
}
