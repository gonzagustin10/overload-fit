-- Performance (0001_unindexed_foreign_keys): índice para la FK user_profiles.user_id,
-- que además es la columna que usa la política RLS.
create index if not exists idx_user_profiles_user on public.user_profiles (user_id);
