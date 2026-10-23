import type { SupabaseClient } from '@supabase/supabase-js';

import type { SyncedTable } from '../db/schema';
import type { RemoteRow } from '../db/sync/tableSpecs';

/** Lo mínimo que el motor de sync necesita del backend (en tests se usa una versión en memoria). */
export interface RemoteStore {
  /** Inserta o actualiza por id. */
  upsert: (table: SyncedTable, rows: readonly RemoteRow[]) => Promise<void>;
  /** Filas con updated_at >= since (todas si since es null), ordenadas por updated_at e id. */
  fetchChanges: (table: SyncedTable, since: string | null, limit: number) => Promise<RemoteRow[]>;
  /** Si la cuenta ya tiene una rutina activa (para la migración del perfil local). */
  hasActiveSplit: (userId: string) => Promise<boolean>;
  /** Si la cuenta ya tiene perfil guardado (para la migración del perfil local). */
  hasProfile: (userId: string) => Promise<boolean>;
}

export function createSupabaseRemoteStore(client: SupabaseClient): RemoteStore {
  return {
    upsert: async (table, rows) => {
      if (rows.length === 0) return;
      const { error } = await client.from(table).upsert(rows as RemoteRow[], { onConflict: 'id' });
      if (error) throw new Error(`Error subiendo ${table}: ${error.message}`);
    },

    fetchChanges: async (table, since, limit) => {
      let query = client.from(table).select('*').order('updated_at').order('id').limit(limit);
      if (since) query = query.gte('updated_at', since);
      const { data, error } = await query;
      if (error) throw new Error(`Error descargando ${table}: ${error.message}`);
      return (data ?? []) as RemoteRow[];
    },

    hasActiveSplit: async (userId) => {
      const { data, error } = await client
        .from('split_configs')
        .select('id')
        .eq('user_id', userId)
        .eq('is_active', true)
        .is('deleted_at', null)
        .limit(1);
      if (error) throw new Error(`Error consultando rutinas: ${error.message}`);
      return (data ?? []).length > 0;
    },

    hasProfile: async (userId) => {
      const { data, error } = await client
        .from('user_profiles')
        .select('id')
        .eq('id', userId)
        .is('deleted_at', null)
        .limit(1);
      if (error) throw new Error(`Error consultando el perfil: ${error.message}`);
      return (data ?? []).length > 0;
    },
  };
}
