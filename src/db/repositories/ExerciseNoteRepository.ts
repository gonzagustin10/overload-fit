import type { SQLiteDatabase } from 'expo-sqlite';

import type { ExerciseNote, UUID } from '../../types/types';
import { nowISO } from '../../utils/dates';
import { generateId } from '../../utils/uuid';
import { runInTransaction } from '../transaction';

export const MAX_NOTE_LENGTH = 500;

interface ExerciseNoteRow {
  id: string;
  user_id: string;
  exercise_id: string;
  note: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

const mapNote = (row: ExerciseNoteRow): ExerciseNote => ({
  id: row.id,
  userId: row.user_id,
  exerciseId: row.exercise_id,
  note: row.note,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
  deletedAt: row.deleted_at,
});

/** La nota vigente de cada ejercicio: si hay más de una (dos dispositivos), la última modificada. */
const LATEST_NOTE = `t.user_id = $userId AND t.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM exercise_notes n
    WHERE n.user_id = t.user_id AND n.exercise_id = t.exercise_id AND n.deleted_at IS NULL
      AND (n.updated_at > t.updated_at OR (n.updated_at = t.updated_at AND n.id > t.id))
  )`;

/** Una nota por usuario y ejercicio. */
export class ExerciseNoteRepository {
  constructor(private readonly db: SQLiteDatabase) {}

  async get(userId: UUID, exerciseId: UUID): Promise<ExerciseNote | null> {
    const row = await this.db.getFirstAsync<ExerciseNoteRow>(
      `SELECT * FROM exercise_notes t WHERE ${LATEST_NOTE} AND t.exercise_id = $exerciseId`,
      { $userId: userId, $exerciseId: exerciseId },
    );
    return row ? mapNote(row) : null;
  }

  /** Notas de todos los ejercicios del usuario, por id de ejercicio. */
  async getAll(userId: UUID): Promise<Record<UUID, ExerciseNote>> {
    const rows = await this.db.getAllAsync<ExerciseNoteRow>(`SELECT * FROM exercise_notes t WHERE ${LATEST_NOTE}`, {
      $userId: userId,
    });
    return Object.fromEntries(rows.map((row) => [row.exercise_id, mapNote(row)]));
  }

  /**
   * Guarda la nota del ejercicio. Vacía la borra. Si quedaron copias de otros dispositivos,
   * se borran: después de guardar queda una sola.
   */
  async save(userId: UUID, exerciseId: UUID, text: string): Promise<ExerciseNote | null> {
    const note = text.trim();
    if (note.length > MAX_NOTE_LENGTH) throw new Error(`La nota puede tener hasta ${MAX_NOTE_LENGTH} caracteres.`);

    const current = await this.get(userId, exerciseId);
    const now = nowISO();
    const saved: ExerciseNote | null = note
      ? {
          id: current?.id ?? generateId(),
          userId,
          exerciseId,
          note,
          createdAt: current?.createdAt ?? now,
          updatedAt: now,
          deletedAt: null,
        }
      : null;

    await runInTransaction(this.db, async (txn) => {
      await txn.runAsync(
        `UPDATE exercise_notes SET deleted_at = $now, updated_at = $now, sync_status = 'pending'
         WHERE user_id = $userId AND exercise_id = $exerciseId AND deleted_at IS NULL
           AND ($keepId IS NULL OR id != $keepId)`,
        { $userId: userId, $exerciseId: exerciseId, $now: now, $keepId: saved?.id ?? null },
      );
      if (!saved) return;
      await txn.runAsync(
        `INSERT INTO exercise_notes (id, user_id, exercise_id, note, created_at, updated_at, deleted_at, sync_status)
         VALUES ($id, $userId, $exerciseId, $note, $createdAt, $now, NULL, 'pending')
         ON CONFLICT (id) DO UPDATE SET note = excluded.note, updated_at = excluded.updated_at,
           deleted_at = NULL, sync_status = 'pending'`,
        {
          $id: saved.id,
          $userId: userId,
          $exerciseId: exerciseId,
          $note: note,
          $createdAt: saved.createdAt,
          $now: now,
        },
      );
    });
    return saved;
  }
}
