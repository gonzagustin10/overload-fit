import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

/**
 * Ejecuta `task` en una transacción.
 *
 * - Android/iOS: `withExclusiveTransactionAsync`, que aísla la transacción de otras
 *   consultas asíncronas (todas las operaciones van por `txn`).
 * - Web: esa API no existe, así que se usa `withTransactionAsync` sobre la misma conexión.
 *   Es menos estricta frente a consultas concurrentes, pero web es solo para revisar la UI.
 */
export function runInTransaction(
  db: SQLiteDatabase,
  task: (txn: SQLiteDatabase) => Promise<void>,
): Promise<void> {
  if (Platform.OS === 'web') return db.withTransactionAsync(() => task(db));
  return db.withExclusiveTransactionAsync((txn) => task(txn));
}
