import type { SyncedTable } from '../../db/schema';
import type { RemoteRow } from '../../db/sync/tableSpecs';
import type { RemoteStore } from '../remoteStore';

/** Padre por el que las políticas RLS validan la propiedad de cada tabla hija. */
const PARENTS: Partial<Record<SyncedTable, { table: SyncedTable; column: string }>> = {
  split_days: { table: 'split_configs', column: 'split_id' },
  routine_exercises: { table: 'split_days', column: 'split_day_id' },
  set_logs: { table: 'workout_logs', column: 'workout_log_id' },
};

/**
 * Supabase en memoria, solo para tests. Imita lo relevante del servidor real:
 * - upsert por id,
 * - updated_at lo asigna el servidor en cada escritura (trigger 0002), con reloj propio,
 * - timestamps en formato Postgres ("2026-10-11T10:00:00.123000+00:00"),
 * - RLS de las tablas hijas: un hijo cuyo padre no existe en el servidor se rechaza.
 */
export class FakeRemoteStore implements RemoteStore {
  readonly tables = new Map<SyncedTable, Map<string, RemoteRow>>();
  readonly upsertCalls: { table: SyncedTable; rows: RemoteRow[] }[] = [];
  private clock = Date.parse('2026-10-11T12:00:00.000Z');
  /** Para simular fallas de red / RLS en una tabla. */
  failOn: SyncedTable | null = null;

  private serverNow(): string {
    this.clock += 1;
    return new Date(this.clock).toISOString().replace('Z', '000+00:00');
  }

  rows(table: SyncedTable): RemoteRow[] {
    return [...(this.tables.get(table)?.values() ?? [])];
  }

  get(table: SyncedTable, id: string): RemoteRow | undefined {
    return this.tables.get(table)?.get(id);
  }

  /** Escribe como si lo hubiera hecho otro dispositivo. */
  seed(table: SyncedTable, row: RemoteRow): void {
    this.write(table, [row]);
  }

  async upsert(table: SyncedTable, rows: readonly RemoteRow[]): Promise<void> {
    if (this.failOn === table) throw new Error(`Error subiendo ${table}: falla simulada`);
    const parent = PARENTS[table];
    if (parent && rows.some((row) => !this.get(parent.table, String(row[parent.column])))) {
      throw new Error(`Error subiendo ${table}: new row violates row-level security policy for table "${table}"`);
    }
    this.write(table, rows);
  }

  private write(table: SyncedTable, rows: readonly RemoteRow[]): void {
    this.upsertCalls.push({ table, rows: rows.map((r) => ({ ...r })) });
    const store = this.tables.get(table) ?? new Map<string, RemoteRow>();
    for (const row of rows) {
      const id = String(row.id);
      const existing = store.get(id);
      store.set(id, { ...existing, ...row, created_at: existing?.created_at ?? row.created_at, updated_at: this.serverNow() });
    }
    this.tables.set(table, store);
  }

  async fetchChanges(table: SyncedTable, since: string | null, limit: number): Promise<RemoteRow[]> {
    const sinceMs = since ? Date.parse(since) : -Infinity;
    return this.rows(table)
      .filter((r) => Date.parse(String(r.updated_at).replace('000+00:00', 'Z')) >= sinceMs)
      .sort((a, b) => String(a.updated_at).localeCompare(String(b.updated_at)) || String(a.id).localeCompare(String(b.id)))
      .slice(0, limit);
  }

  async hasActiveSplit(userId: string): Promise<boolean> {
    return this.rows('split_configs').some((r) => r.user_id === userId && r.is_active === true && r.deleted_at === null);
  }

  async hasProfile(userId: string): Promise<boolean> {
    return this.rows('user_profiles').some((r) => r.id === userId && r.deleted_at === null);
  }
}
