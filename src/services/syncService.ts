import type { SyncedTable } from '../db/schema';
import { getLocalSyncDao, type LocalSyncDao } from '../db/sync/LocalSyncDao';
import { TABLE_SPECS, toLocalRow, toRemoteRow } from '../db/sync/tableSpecs';
import type { UUID } from '../types/types';
import { createSupabaseRemoteStore, type RemoteStore } from './remoteStore';
import { createLogger } from '../utils/logger';
import { getSupabase } from './supabase';

const log = createLogger('sync');

const PUSH_BATCH = 200;
const PULL_PAGE = 500;
/** Máximo de lotes por tabla en una corrida (corta cualquier bucle inesperado). */
const MAX_BATCHES = 1000;
/**
 * Al descargar se vuelve un poco atrás en el tiempo: una transacción que empezó antes
 * pero se confirmó después del último pull tendría un updated_at "viejo".
 * Re-descargar esas filas es inocuo (el upsert local es idempotente).
 */
const PULL_OVERLAP_MS = 60_000;

export type TableCounts = Partial<Record<SyncedTable, number>>;

export interface SyncResult {
  pushed: TableCounts;
  pulled: TableCounts;
}

export interface SyncService {
  /** Sube las filas 'pending' del usuario (padres antes que hijos) y las marca 'synced'. */
  pushLocalChanges: (userId: UUID) => Promise<TableCounts>;
  /** Baja lo que cambió en Supabase desde el último pull y lo aplica en SQLite. */
  pullRemoteChanges: (userId: UUID) => Promise<TableCounts>;
  /** Push + pull. Si ya hay una sincronización en curso, devuelve esa misma promesa. */
  syncNow: (userId: UUID) => Promise<SyncResult>;
}

const cursorKey = (userId: UUID, table: SyncedTable) => `${userId}:${table}`;

/** Total de filas en un resultado de push o pull. */
export const countRows = (counts: TableCounts): number =>
  Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0);

export function createSyncService(deps: {
  getDao: () => Promise<LocalSyncDao>;
  remote: RemoteStore;
}): SyncService {
  const { remote } = deps;
  let inFlight: Promise<SyncResult> | null = null;

  const pushLocalChanges = async (userId: UUID): Promise<TableCounts> => {
    const dao = await deps.getDao();
    const pushed: TableCounts = {};

    for (const spec of TABLE_SPECS) {
      let count = 0;
      for (let batch = 0; batch < MAX_BATCHES; batch++) {
        const rows = await dao.getPendingRows(spec.table, userId, PUSH_BATCH);
        if (rows.length === 0) break;

        await remote.upsert(spec.table, rows.map((row) => toRemoteRow(spec, row)));
        await dao.markSynced(
          spec.table,
          rows.map((row) => ({ id: String(row.id), updatedAt: String(row.updated_at) })),
        );
        count += rows.length;
        if (rows.length < PUSH_BATCH) break;
      }
      if (count > 0) pushed[spec.table] = count;
    }
    return pushed;
  };

  const pullRemoteChanges = async (userId: UUID): Promise<TableCounts> => {
    const dao = await deps.getDao();
    const pulled: TableCounts = {};

    for (const spec of TABLE_SPECS) {
      const key = cursorKey(userId, spec.table);
      const cursor = await dao.getCursor(key);
      let since = cursor ? new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString() : null;
      let newest = cursor;
      let count = 0;

      for (let page = 0; page < MAX_BATCHES; page++) {
        const remoteRows = await remote.fetchChanges(spec.table, since, PULL_PAGE);
        if (remoteRows.length === 0) break;

        const rows = remoteRows.map((row) => toLocalRow(spec, row));
        count += await dao.applyRemoteRows(spec.table, rows);

        const lastUpdatedAt = String(rows[rows.length - 1]?.updated_at);
        if (newest === null || lastUpdatedAt > newest) newest = lastUpdatedAt;
        // Página incompleta = no hay más. Si el cursor no avanzó, se corta para no ciclar.
        if (remoteRows.length < PULL_PAGE || lastUpdatedAt === since) break;
        since = lastUpdatedAt;
      }

      if (newest && newest !== cursor) await dao.setCursor(key, newest);
      if (count > 0) pulled[spec.table] = count;
    }
    return pulled;
  };

  const syncNow = (userId: UUID): Promise<SyncResult> => {
    inFlight ??= (async () => {
      const startedAt = Date.now();
      log.debug('Sincronizando…');
      try {
        // Primero push: así lo local pendiente no queda "pisado" por versiones remotas viejas.
        const pushed = await pushLocalChanges(userId);
        const pulled = await pullRemoteChanges(userId);
        log.info(
          `OK en ${Date.now() - startedAt} ms · subidas ${countRows(pushed)} ${JSON.stringify(pushed)}` +
            ` · bajadas ${countRows(pulled)} ${JSON.stringify(pulled)}`,
        );
        return { pushed, pulled };
      } catch (error) {
        log.warn(`Falló tras ${Date.now() - startedAt} ms:`, error instanceof Error ? error.message : error);
        throw error;
      } finally {
        inFlight = null;
      }
    })();
    return inFlight;
  };

  return { pushLocalChanges, pullRemoteChanges, syncNow };
}

let defaultService: SyncService | null | undefined;

/** Servicio sobre Supabase real, o null si Supabase no está configurado. */
export function getSyncService(): SyncService | null {
  if (defaultService === undefined) {
    const client = getSupabase();
    defaultService = client
      ? createSyncService({ getDao: getLocalSyncDao, remote: createSupabaseRemoteStore(client) })
      : null;
  }
  return defaultService;
}

/** El almacén remoto por defecto (o null sin Supabase), compartido con el flujo de login. */
export function getRemoteStore(): RemoteStore | null {
  const client = getSupabase();
  return client ? createSupabaseRemoteStore(client) : null;
}
