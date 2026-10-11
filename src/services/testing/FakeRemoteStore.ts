import type { SyncedTable } from '../../db/schema';
import type { RemoteRow } from '../../db/sync/tableSpecs';
import type { RemoteStore } from '../remoteStore';

/**
 * Supabase en memoria, solo para tests. Imita lo relevante del servidor real:
 * - upsert por id,
 * - updated_at lo asigna el servidor en cada escritura (trigger 0002), con reloj propio,
 * - timestamps en formato Postgres ("2026-10-11T10:00:00.123000+00:00").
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
    void this.upsert(table, [row]);
  }

  async upsert(table: SyncedTable, rows: readonly RemoteRow[]): Promise<void> {
    if (this.failOn === table) throw new Error(`Error subiendo ${table}: falla simulada`);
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
}
