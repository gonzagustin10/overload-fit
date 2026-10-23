import type { SQLiteDatabase } from 'expo-sqlite';

import type { BodyWeightLog, LocalDateString, UUID } from '../../types/types';
import { isLocalDate, nowISO, toLocalDate } from '../../utils/dates';
import { generateId } from '../../utils/uuid';
import { runInTransaction } from '../transaction';
import { mapBodyWeightLog, type BodyWeightLogRow } from '../mappers';

export const MIN_BODY_WEIGHT_KG = 20;
export const MAX_BODY_WEIGHT_KG = 400;

/**
 * Registros de peso corporal: uno por día. Si dos dispositivos registraron el mismo día
 * (offline), al leer gana el modificado más recientemente.
 */
export class BodyWeightRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  /** Un registro por fecha, del más reciente al más antiguo. `since` filtra desde esa fecha (incluida). */
  async list(userId: UUID, { since }: { since?: LocalDateString } = {}): Promise<BodyWeightLog[]> {
    const rows = await this.db.getAllAsync<BodyWeightLogRow>(
      `SELECT * FROM body_weight_logs t
       WHERE user_id = $userId AND deleted_at IS NULL
         ${since ? 'AND logged_on >= $since' : ''}
         AND NOT EXISTS (
           SELECT 1 FROM body_weight_logs n
           WHERE n.user_id = t.user_id AND n.logged_on = t.logged_on AND n.deleted_at IS NULL
             AND (n.updated_at > t.updated_at OR (n.updated_at = t.updated_at AND n.id > t.id))
         )
       ORDER BY logged_on DESC`,
      { $userId: userId, $since: since ?? null },
    );
    return rows.map(mapBodyWeightLog);
  }

  /** El registro más reciente (para cálculos que necesitan el peso actual). */
  async getLatest(userId: UUID): Promise<BodyWeightLog | null> {
    const [latest] = await this.list(userId);
    return latest ?? null;
  }

  /**
   * Registra el peso de un día. Si ya había registro ese día, lo reemplaza (el anterior queda
   * borrado lógicamente para que el borrado llegue a los otros dispositivos).
   */
  async log(userId: UUID, loggedOn: LocalDateString, weightKg: number): Promise<BodyWeightLog> {
    if (!isLocalDate(loggedOn)) throw new Error(`Fecha inválida: ${loggedOn}`);
    if (loggedOn > toLocalDate()) throw new Error('No se puede registrar un peso con fecha futura.');
    if (!Number.isFinite(weightKg) || weightKg < MIN_BODY_WEIGHT_KG || weightKg > MAX_BODY_WEIGHT_KG) {
      throw new Error(`El peso tiene que estar entre ${MIN_BODY_WEIGHT_KG} y ${MAX_BODY_WEIGHT_KG} kg.`);
    }

    const now = nowISO();
    const entry: BodyWeightLog = {
      id: generateId(),
      userId,
      loggedOn,
      weightKg: Math.round(weightKg * 100) / 100,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };

    await runInTransaction(this.db, async (txn) => {
      await txn.runAsync(
        `UPDATE body_weight_logs SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE user_id = $userId AND logged_on = $loggedOn AND deleted_at IS NULL`,
        { $userId: userId, $loggedOn: loggedOn, $now: now },
      );
      await txn.runAsync(
        `INSERT INTO body_weight_logs (id, user_id, logged_on, weight_kg, created_at, updated_at, deleted_at, sync_status)
         VALUES ($id, $userId, $loggedOn, $weightKg, $now, $now, NULL, 'pending')`,
        { $id: entry.id, $userId: userId, $loggedOn: loggedOn, $weightKg: entry.weightKg, $now: now },
      );
    });
    return entry;
  }

  /** Borra (lógicamente) todos los registros de ese día. */
  async deleteDay(userId: UUID, loggedOn: LocalDateString): Promise<void> {
    const now = nowISO();
    await this.db.runAsync(
      `UPDATE body_weight_logs SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
       WHERE user_id = $userId AND logged_on = $loggedOn AND deleted_at IS NULL`,
      { $userId: userId, $loggedOn: loggedOn, $now: now },
    );
  }
}
